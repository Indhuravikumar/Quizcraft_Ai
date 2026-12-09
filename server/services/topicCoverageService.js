/**
 * Topic Coverage Service
 * Extracts sections, concepts, definitions, and rules from the source material
 * and builds a coverage map to distribute question generation evenly across the document.
 */

/**
 * Extracts sections, subheadings, and distinct concepts from raw text.
 */
export function extractSourceCoverage(text) {
  if (!text || typeof text !== 'string') {
    return { sections: [], coverageMap: [] };
  }

  const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  const sections = [];
  let currentSection = null;

  for (const line of lines) {
    // Check if line looks like a heading or key concept header (Markdown headings, numbered sections, short bold lines)
    const isHeading = /^#{1,4}\s+/.test(line) ||
      /^[0-9]+\.\s+[A-Z]/.test(line) ||
      /^[A-Z][A-Za-z0-9\s:_-]{2,40}:$/.test(line) ||
      (line.length <= 45 && line.length >= 4 && !line.endsWith('.') && /^[A-Z]/.test(line));

    if (isHeading) {
      const cleanHeading = line.replace(/^[#0-9.\s*_-]+/, '').replace(/[:*]+$/, '').trim();
      if (cleanHeading && cleanHeading.length >= 3 && cleanHeading.length <= 50) {
        if (currentSection && currentSection.content.trim().length > 0) {
          sections.push(currentSection);
        }
        currentSection = {
          name: cleanHeading,
          content: ''
        };
        continue;
      }
    }

    if (currentSection) {
      currentSection.content += (currentSection.content ? ' ' : '') + line;
    } else {
      // First section before any heading
      currentSection = {
        name: 'Introduction & Core Concepts',
        content: line
      };
    }
  }

  if (currentSection && currentSection.content.trim().length > 0) {
    sections.push(currentSection);
  }

  // If text had no headings or only 1 big section, partition logically by paragraphs
  if (sections.length <= 1) {
    const paragraphs = text
      .split(/\n\s*\n/)
      .map(p => p.trim())
      .filter(p => p.length >= 60);

    if (paragraphs.length >= 2) {
      const partitioned = paragraphs.map((p, idx) => {
        // Find first few words as subtopic label
        const firstWords = p.split(/\s+/).slice(0, 4).join(' ').replace(/[^a-zA-Z0-9\s]/g, '');
        return {
          name: firstWords ? `Concept: ${firstWords}` : `Section ${idx + 1}`,
          content: p
        };
      });
      return {
        sections: partitioned,
        coverageMap: partitioned.map(s => s.name)
      };
    }
  }

  // Fallback if still 1 section
  if (sections.length === 0) {
    sections.push({ name: 'Core Concepts', content: text });
  }

  return {
    sections,
    coverageMap: sections.map(s => s.name)
  };
}

/**
 * Allocates requested question count across available sections/concepts.
 * Ensures balanced distribution without one section dominating.
 */
export function allocateQuestionCount(sections, totalCount) {
  if (!sections || sections.length === 0) return [];
  const count = Math.max(1, totalCount);

  // If fewer questions than sections, select a representative spread of sections
  if (count < sections.length) {
    const step = sections.length / count;
    const selected = [];
    for (let i = 0; i < count; i++) {
      const idx = Math.min(Math.floor(i * step), sections.length - 1);
      selected.push({
        section: sections[idx].name,
        targetQuestions: 1
      });
    }
    return selected;
  }

  // If more questions than sections, allocate evenly then distribute remainder
  const basePerSection = Math.floor(count / sections.length);
  let remainder = count % sections.length;

  return sections.map((sec, idx) => {
    const allocated = basePerSection + (remainder > 0 ? 1 : 0);
    if (remainder > 0) remainder--;
    return {
      section: sec.name,
      targetQuestions: allocated
    };
  });
}

/**
 * Analyzes questions against available sections to build the coverage report.
 */
export function computeTopicCoverageReport(sections, questions) {
  const allSectionNames = (sections || []).map(s => s.name);
  const testedTopicsSet = new Set();

  (questions || []).forEach(q => {
    if (q.topic && typeof q.topic === 'string') {
      testedTopicsSet.add(q.topic.trim());
    }
  });

  const testedTopics = Array.from(testedTopicsSet);
  
  // Determine which sections have tested representation (case-insensitive fuzzy or substring)
  const coveredSections = allSectionNames.filter(secName => {
    const secLower = secName.toLowerCase();
    return testedTopics.some(top => {
      const topLower = top.toLowerCase();
      return secLower.includes(topLower) || topLower.includes(secLower);
    });
  });

  const uncoveredSections = allSectionNames.filter(secName => !coveredSections.includes(secName));

  return {
    sectionsFound: allSectionNames,
    testedTopics: testedTopics,
    uncoveredTopics: uncoveredSections,
    totalSectionsCount: allSectionNames.length,
    testedSectionsCount: coveredSections.length
  };
}
