import type { LearningQuestion, QuestionType } from '@/store/useDataStore';

export const QUESTION_TYPES: QuestionType[] = [
  'Multiple choice',
  'True or false',
  'Fill in the gap',
  'Short answer',
  'Calculation',
  'Essay',
];

const OBJECTIVE: QuestionType[] = ['Multiple choice', 'True or false', 'Fill in the gap', 'Calculation'];

export function isObjective(type: QuestionType) {
  return OBJECTIVE.includes(type);
}

export function blankQuestion(type: QuestionType = 'Multiple choice'): LearningQuestion {
  return {
    id: `q-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
    type,
    prompt: '',
    options: type === 'Multiple choice' ? ['', '', '', ''] : type === 'True or false' ? ['True', 'False'] : undefined,
    answer: '',
    marks: 1,
  };
}
