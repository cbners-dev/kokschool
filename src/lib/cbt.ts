import type { LearningQuestion } from '@/store/useDataStore';

export interface ParsedQuestions {
  questions: LearningQuestion[];
  errors: string[];
}

export const CBT_BULK_SAMPLE = `1. What is the capital of Nigeria?
A. Lagos
B. Abuja
C. Kano
D. Ibadan
Answer: B

2. Water boils at 100 degrees Celsius at sea level.
A. True
B. False
Answer: A
Marks: 2

3. The process by which plants make their food is called ______.
Answer: photosynthesis`;

/**
 * Parse a pasted/uploaded list of questions into CBT-ready questions.
 *
 * Blocks are separated by a blank line. Each block contains:
 *   - the question text (optionally numbered, e.g. "1. ...")
 *   - options as "A. ...", "B. ...", etc. (optional; omit for fill-in answers)
 *   - "Answer: <option letter or option text>" (or the expected written answer)
 *   - optional "Marks: <number>"
 */
export function parseBulkQuestions(text: string): ParsedQuestions {
  const blocks = text
    .replace(/\r\n?/g, '\n')
    .split(/\n\s*\n+/)
    .map((block) => block.trim())
    .filter(Boolean);

  const questions: LearningQuestion[] = [];
  const errors: string[] = [];
  const stamp = Date.now();

  blocks.forEach((block, index) => {
    const lines = block
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);

    let prompt = '';
    const options: string[] = [];
    let answerRaw = '';
    let marks = 1;

    for (const line of lines) {
      const answerMatch = line.match(/^answer\s*[:=]\s*(.+)$/i);
      if (answerMatch) {
        answerRaw = answerMatch[1].trim();
        continue;
      }
      const marksMatch = line.match(/^marks?\s*[:=]\s*(\d+)$/i);
      if (marksMatch) {
        marks = Math.max(1, Number(marksMatch[1]));
        continue;
      }
      const optionMatch = line.match(/^([A-Ha-h])[.)]\s+(.+)$/);
      if (optionMatch) {
        options.push(optionMatch[2].trim());
        continue;
      }
      if (!prompt) {
        prompt = line.replace(/^\d+\s*[.)]\s*/, '').trim();
      }
    }

    if (!prompt) {
      errors.push(`Block ${index + 1}: missing question text.`);
      return;
    }
    if (!answerRaw) {
      errors.push(`Block ${index + 1}: missing "Answer:" line.`);
      return;
    }

    let answer = answerRaw;
    let type: LearningQuestion['type'] = 'Fill in the gap';
    let finalOptions: string[] | undefined;

    if (options.length > 0) {
      const letterMatch = answerRaw.match(/^([A-Ha-h])$/);
      if (letterMatch) {
        const optionIndex = letterMatch[1].toUpperCase().charCodeAt(0) - 65;
        answer = options[optionIndex] ?? '';
        if (!answer) {
          errors.push(`Block ${index + 1}: answer letter ${answerRaw} has no matching option.`);
          return;
        }
      } else {
        const matched = options.find((option) => option.toLowerCase() === answerRaw.toLowerCase());
        if (!matched) {
          errors.push(`Block ${index + 1}: answer "${answerRaw}" does not match any option.`);
          return;
        }
        answer = matched;
      }

      const isTrueFalse =
        options.length === 2 &&
        options[0].toLowerCase() === 'true' &&
        options[1].toLowerCase() === 'false';
      type = isTrueFalse ? 'True or false' : 'Multiple choice';
      finalOptions = isTrueFalse ? ['True', 'False'] : options;
    }

    questions.push({
      id: `cbt-q-${stamp}-${index}`,
      type,
      prompt,
      options: finalOptions,
      answer,
      marks,
    });
  });

  if (!blocks.length) errors.push('Paste at least one question.');
  return { questions, errors };
}

export function formatCountdown(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const hours = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  const pad = (value: number) => String(value).padStart(2, '0');
  return hours > 0 ? `${hours}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`;
}
