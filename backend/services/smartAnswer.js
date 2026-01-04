const SearchIndex = require('../models/SearchIndex');
const logger = require('../utils/logger');

/**
 * Smart Answer Engine
 * Provides direct answers to queries instead of just links
 */
class SmartAnswerEngine {
  constructor() {
    // Question patterns that trigger direct answers
    this.questionPatterns = {
      what: /^what (is|are|was|were)/i,
      how: /^how (to|do|does|did|can|could)/i,
      when: /^when (is|was|did|will|does)/i,
      where: /^where (is|are|was|were|can)/i,
      who: /^who (is|are|was|were)/i,
      why: /^why (is|are|did|does)/i,
      which: /^which/i
    };

    // Answer templates
    this.templates = {
      definition: 'According to trusted sources, {subject} is {definition}.',
      howTo: 'To {action}, follow these steps: {steps}',
      when: 'Based on available information, {event} {time}.',
      where: '{subject} is located at {location}.',
      who: '{subject} is {description}.',
      why: '{subject} because {reason}.'
    };
  }

  /**
   * Analyze query and generate smart answer
   */
  async generateAnswer(query) {
    try {
      logger.info(`Generating smart answer for: ${query}`);

      // Detect query type
      const queryType = this.detectQueryType(query);

      if (!queryType) {
        return null; // Not a question, return regular search results
      }

      // Search for relevant content
      const searchResults = await this.searchRelevantContent(query);

      if (!searchResults || searchResults.length === 0) {
        return null;
      }

      // Extract answer based on query type
      const answer = await this.extractAnswer(query, queryType, searchResults);

      if (!answer) {
        return null;
      }

      return {
        answer: answer.text,
        confidence: answer.confidence,
        sources: answer.sources,
        type: queryType,
        relatedQuestions: this.generateRelatedQuestions(query)
      };

    } catch (error) {
      logger.error('Error generating smart answer:', error);
      return null;
    }
  }

  /**
   * Detect type of question
   */
  detectQueryType(query) {
    for (const [type, pattern] of Object.entries(this.questionPatterns)) {
      if (pattern.test(query)) {
        return type;
      }
    }
    return null;
  }

  /**
   * Search for relevant content
   */
  async searchRelevantContent(query) {
    try {
      const results = await SearchIndex.find(
        { $text: { $search: query }, indexed: true, isSpam: false },
        { score: { $meta: 'textScore' } }
      )
        .sort({ score: { $meta: 'textScore' }, qualityScore: -1, pageRank: -1 })
        .limit(10);

      return results;
    } catch (error) {
      logger.error('Error searching content:', error);
      return [];
    }
  }

  /**
   * Extract answer from search results
   */
  async extractAnswer(query, queryType, results) {
    const extractors = {
      what: this.extractDefinition.bind(this),
      how: this.extractHowTo.bind(this),
      when: this.extractWhen.bind(this),
      where: this.extractWhere.bind(this),
      who: this.extractWho.bind(this),
      why: this.extractWhy.bind(this),
      which: this.extractOptions.bind(this)
    };

    const extractor = extractors[queryType];
    if (!extractor) {
      return null;
    }

    return await extractor(query, results);
  }

  /**
   * Extract definition-type answers
   */
  async extractDefinition(query, results) {
    const subject = query.replace(/^what (is|are|was|were)\s+/i, '').trim();

    // Find sentences containing the subject
    const definitions = [];

    for (const result of results.slice(0, 3)) {
      const content = result.content + ' ' + result.description;
      const sentences = content.split(/[.!?]+/);

      for (const sentence of sentences) {
        if (sentence.toLowerCase().includes(subject.toLowerCase())) {
          const cleaned = sentence.trim();
          if (cleaned.length > 20 && cleaned.length < 500) {
            definitions.push({
              text: cleaned,
              source: result.title,
              url: result.url,
              quality: result.qualityScore
            });
          }
        }
      }
    }

    if (definitions.length === 0) {
      return null;
    }

    // Sort by quality and select best
    definitions.sort((a, b) => b.quality - a.quality);

    const bestDef = definitions[0];

    return {
      text: bestDef.text,
      confidence: this.calculateConfidence(definitions),
      sources: definitions.slice(0, 3).map(d => ({
        title: d.source,
        url: d.url,
        credibility: d.quality / 100
      }))
    };
  }

  /**
   * Extract how-to answers
   */
  async extractHowTo(query, results) {
    const action = query.replace(/^how (to|do|does)\s+/i, '').trim();

    // Look for numbered lists or step sequences
    const steps = [];

    for (const result of results.slice(0, 3)) {
      const content = result.content;

      // Find numbered steps
      const stepPattern = /(?:^|\n)(?:\d+[\.)]\s*|Step \d+:?\s*)([^\n]+)/gi;
      const matches = content.matchAll(stepPattern);

      let resultSteps = [];
      for (const match of matches) {
        if (match[1]) {
          resultSteps.push(match[1].trim());
        }
      }

      if (resultSteps.length >= 3) {
        steps.push({
          steps: resultSteps.slice(0, 10),
          source: result.title,
          url: result.url,
          quality: result.qualityScore
        });
      }
    }

    if (steps.length === 0) {
      return null;
    }

    // Select highest quality source
    steps.sort((a, b) => b.quality - a.quality);
    const best = steps[0];

    const formattedSteps = best.steps.map((step, i) =>
      `${i + 1}. ${step}`
    ).join('\n');

    return {
      text: `To ${action}:\n\n${formattedSteps}`,
      confidence: this.calculateConfidence(steps),
      sources: steps.slice(0, 3).map(s => ({
        title: s.source,
        url: s.url,
        credibility: s.quality / 100
      }))
    };
  }

  /**
   * Extract time-based answers
   */
  async extractWhen(query, results) {
    const event = query.replace(/^when (is|was|did|will|does)\s+/i, '').trim();

    // Look for dates and times
    const timePatterns = [
      /\b\d{4}\b/, // Year
      /\b(?:January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{1,2}(?:,\s+\d{4})?\b/i, // Month Day, Year
      /\b\d{1,2}\/\d{1,2}\/\d{2,4}\b/, // Date
      /\b(?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)\b/i // Day of week
    ];

    for (const result of results.slice(0, 3)) {
      const content = result.content + ' ' + result.description;
      const sentences = content.split(/[.!?]+/);

      for (const sentence of sentences) {
        if (sentence.toLowerCase().includes(event.toLowerCase())) {
          for (const pattern of timePatterns) {
            const match = sentence.match(pattern);
            if (match) {
              return {
                text: sentence.trim(),
                confidence: 0.7,
                sources: [{
                  title: result.title,
                  url: result.url,
                  credibility: result.qualityScore / 100
                }]
              };
            }
          }
        }
      }
    }

    return null;
  }

  /**
   * Extract location-based answers
   */
  async extractWhere(query, results) {
    const subject = query.replace(/^where (is|are|was|were|can)\s+/i, '').trim();

    // Look for location indicators
    const locationWords = ['located', 'found', 'situated', 'in', 'at', 'near'];

    for (const result of results.slice(0, 3)) {
      const content = result.content + ' ' + result.description;
      const sentences = content.split(/[.!?]+/);

      for (const sentence of sentences) {
        const lower = sentence.toLowerCase();
        if (lower.includes(subject.toLowerCase())) {
          const hasLocation = locationWords.some(word => lower.includes(word));
          if (hasLocation) {
            return {
              text: sentence.trim(),
              confidence: 0.75,
              sources: [{
                title: result.title,
                url: result.url,
                credibility: result.qualityScore / 100
              }]
            };
          }
        }
      }
    }

    return null;
  }

  /**
   * Extract who/person answers
   */
  async extractWho(query, results) {
    return this.extractDefinition(query, results);
  }

  /**
   * Extract why/reason answers
   */
  async extractWhy(query, results) {
    const subject = query.replace(/^why (is|are|did|does)\s+/i, '').trim();

    const reasonWords = ['because', 'due to', 'since', 'as', 'reason'];

    for (const result of results.slice(0, 3)) {
      const content = result.content + ' ' + result.description;
      const sentences = content.split(/[.!?]+/);

      for (const sentence of sentences) {
        const lower = sentence.toLowerCase();
        if (lower.includes(subject.toLowerCase())) {
          const hasReason = reasonWords.some(word => lower.includes(word));
          if (hasReason) {
            return {
              text: sentence.trim(),
              confidence: 0.7,
              sources: [{
                title: result.title,
                url: result.url,
                credibility: result.qualityScore / 100
              }]
            };
          }
        }
      }
    }

    return null;
  }

  /**
   * Extract option-based answers (which questions)
   */
  async extractOptions(query, results) {
    // Look for bullet points or lists
    const options = [];

    for (const result of results.slice(0, 3)) {
      const content = result.content;

      // Find bullet points or numbered lists
      const listPattern = /(?:^|\n)(?:[•\-*]\s*|\d+[\.)]\s*)([^\n]+)/gi;
      const matches = content.matchAll(listPattern);

      let resultOptions = [];
      for (const match of matches) {
        if (match[1]) {
          resultOptions.push(match[1].trim());
        }
      }

      if (resultOptions.length >= 2) {
        options.push({
          options: resultOptions.slice(0, 5),
          source: result.title,
          url: result.url,
          quality: result.qualityScore
        });
      }
    }

    if (options.length === 0) {
      return null;
    }

    const best = options[0];
    const formattedOptions = best.options.map((opt, i) =>
      `• ${opt}`
    ).join('\n');

    return {
      text: formattedOptions,
      confidence: 0.7,
      sources: [{
        title: best.source,
        url: best.url,
        credibility: best.quality / 100
      }]
    };
  }

  /**
   * Calculate confidence score
   */
  calculateConfidence(items) {
    if (!items || items.length === 0) return 0;

    // More items and higher quality = higher confidence
    const avgQuality = items.reduce((sum, item) => sum + (item.quality || 0), 0) / items.length;
    const countFactor = Math.min(items.length / 3, 1);

    return Math.min((avgQuality / 100) * countFactor, 0.95);
  }

  /**
   * Generate related questions
   */
  generateRelatedQuestions(query) {
    const subject = query.replace(/^(what|how|when|where|who|why|which)\s+(is|are|was|were|do|does|did|to|can|could)\s+/i, '').trim();

    return [
      `How to ${subject}`,
      `What is ${subject}`,
      `Why ${subject}`,
      `Where to find ${subject}`,
      `When ${subject}`
    ].slice(0, 3);
  }
}

module.exports = SmartAnswerEngine;
