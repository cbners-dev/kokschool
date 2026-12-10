import { Plus, Trash2 } from 'lucide-react';
import { Badge, Field, fieldClass } from '@/components/portal/ui';
import { cn } from '@/lib/cn';
import { shuffleWithSeed } from '@/lib/engagement';
import { QUESTION_TYPES, blankQuestion } from '@/lib/questions';
import type { LearningQuestion, QuestionType } from '@/store/useDataStore';

export function QuestionBuilder({
  questions,
  onChange,
}: {
  questions: LearningQuestion[];
  onChange: (questions: LearningQuestion[]) => void;
}) {
  const update = (id: string, updates: Partial<LearningQuestion>) =>
    onChange(questions.map((question) => (question.id === id ? { ...question, ...updates } : question)));

  const remove = (id: string) => onChange(questions.filter((question) => question.id !== id));

  return (
    <div className="space-y-3">
      {questions.map((question, index) => (
        <div key={question.id} className="rounded-xl border border-black/10 bg-slate-50/60 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-brand-ink text-[10px] font-bold text-brand-gold">
                {index + 1}
              </span>
              <Badge tone="sky">{question.type}</Badge>
            </div>
            <button
              type="button"
              onClick={() => remove(question.id)}
              className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-brand-red/5 hover:text-brand-red"
              aria-label={`Remove question ${index + 1}`}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_140px]">
            <Field label="Question" required>
              <input
                value={question.prompt}
                onChange={(e) => update(question.id, { prompt: e.target.value })}
                className={fieldClass}
                placeholder="Write the question exactly as the student should see it"
              />
            </Field>
            <Field label="Marks" required>
              <input
                type="number"
                min={1}
                value={question.marks}
                onChange={(e) => update(question.id, { marks: Math.max(1, Number(e.target.value)) })}
                className={fieldClass}
              />
            </Field>
          </div>

          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <Field label="Question type">
              <select
                value={question.type}
                onChange={(e) => {
                  const type = e.target.value as QuestionType;
                  update(question.id, {
                    type,
                    options:
                      type === 'Multiple choice'
                        ? question.options?.length === 4
                          ? question.options
                          : ['', '', '', '']
                        : type === 'True or false'
                          ? ['True', 'False']
                          : undefined,
                    answer: '',
                  });
                }}
                className={fieldClass}
              >
                {QUESTION_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </Field>

            {question.type === 'Multiple choice' && (
              <Field label="Correct option" hint="Options are shuffled for each student in quizzes.">
                <select
                  value={question.answer ?? ''}
                  onChange={(e) => update(question.id, { answer: e.target.value })}
                  className={fieldClass}
                >
                  <option value="">Select the correct option</option>
                  {(question.options ?? []).map((option, i) => (
                    <option key={`${question.id}-opt-${i}`} value={option} disabled={!option.trim()}>
                      {option.trim() || `Option ${i + 1} (empty)`}
                    </option>
                  ))}
                </select>
              </Field>
            )}

            {question.type === 'True or false' && (
              <Field label="Correct answer">
                <select
                  value={question.answer ?? ''}
                  onChange={(e) => update(question.id, { answer: e.target.value })}
                  className={fieldClass}
                >
                  <option value="">Select answer</option>
                  <option value="True">True</option>
                  <option value="False">False</option>
                </select>
              </Field>
            )}

            {(question.type === 'Fill in the gap' || question.type === 'Calculation') && (
              <Field label="Correct answer" hint="Use | between accepted alternatives, e.g. 5|five.">
                <input
                  value={question.answer ?? ''}
                  onChange={(e) => update(question.id, { answer: e.target.value })}
                  className={fieldClass}
                />
              </Field>
            )}

            {question.type === 'Short answer' && (
              <Field label="Model answer" hint="Optional. Short answers are reviewed by the teacher.">
                <input
                  value={question.answer ?? ''}
                  onChange={(e) => update(question.id, { answer: e.target.value })}
                  className={fieldClass}
                />
              </Field>
            )}

            {question.type === 'Essay' && (
              <Field label="Marking guidance" hint="Optional note for the teacher.">
                <input
                  value={question.answer ?? ''}
                  onChange={(e) => update(question.id, { answer: e.target.value })}
                  className={fieldClass}
                />
              </Field>
            )}
          </div>

          {question.type === 'Multiple choice' && (
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {(question.options ?? []).map((option, optionIndex) => (
                <input
                  key={`${question.id}-option-${optionIndex}`}
                  value={option}
                  onChange={(e) => {
                    const options = [...(question.options ?? [])];
                    const previous = options[optionIndex];
                    options[optionIndex] = e.target.value;
                    update(question.id, {
                      options,
                      answer: question.answer === previous ? e.target.value : question.answer,
                    });
                  }}
                  className={fieldClass}
                  placeholder={`Option ${optionIndex + 1}`}
                />
              ))}
            </div>
          )}
        </div>
      ))}

      <div className="flex flex-wrap gap-2">
        {(['Multiple choice', 'Short answer', 'Essay'] as QuestionType[]).map((type) => (
          <button
            key={type}
            type="button"
            onClick={() => onChange([...questions, blankQuestion(type)])}
            className="inline-flex items-center gap-1.5 rounded-lg border border-black/10 bg-white px-3 py-2 text-[11px] font-bold text-brand-ink hover:border-brand-red/40 hover:text-brand-red"
          >
            <Plus className="h-3.5 w-3.5" /> {type}
          </button>
        ))}
      </div>
    </div>
  );
}

export function QuestionPlayer({
  questions,
  answers,
  onChange,
  readOnly,
  shuffleSeed,
  revealAnswers,
}: {
  questions: LearningQuestion[];
  answers: Record<string, string>;
  onChange: (answers: Record<string, string>) => void;
  readOnly?: boolean;
  shuffleSeed?: string;
  revealAnswers?: boolean;
}) {
  const setAnswer = (questionId: string, value: string) =>
    onChange({ ...answers, [questionId]: value });

  return (
    <div className="space-y-4">
      {questions.map((question, index) => {
        const options =
          question.type === 'Multiple choice' && shuffleSeed && question.options
            ? shuffleWithSeed(question.options, `${shuffleSeed}-${question.id}`)
            : question.type === 'True or false'
              ? question.options ?? ['True', 'False']
              : question.options;
        const value = answers[question.id] ?? '';
        return (
          <div key={question.id} className="rounded-xl border border-black/5 bg-white p-4">
            <div className="flex items-start justify-between gap-3">
              <p className="text-[13px] font-semibold leading-6 text-brand-ink">
                <span className="mr-1.5 text-slate-400">{index + 1}.</span>
                {question.prompt || 'Untitled question'}
              </p>
              <Badge tone="slate">{question.marks} {question.marks === 1 ? 'mark' : 'marks'}</Badge>
            </div>

            <div className="mt-3">
              {(question.type === 'Multiple choice' || question.type === 'True or false') && options ? (
                <div className={cn('grid gap-2', options.length > 2 && 'sm:grid-cols-2')}>
                  {options.map((option, optionIndex) => {
                    const selected = value === option;
                    return (
                      <button
                        key={`${question.id}-answer-${optionIndex}`}
                        type="button"
                        disabled={readOnly}
                        onClick={() => setAnswer(question.id, option)}
                        className={cn(
                          'flex items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left text-[12px] font-medium transition-colors',
                          selected
                            ? 'border-brand-red bg-brand-red/5 text-brand-red'
                            : 'border-black/10 bg-white text-slate-600 hover:border-brand-red/30',
                          readOnly && 'cursor-default',
                        )}
                      >
                        <span
                          className={cn(
                            'flex h-4 w-4 shrink-0 items-center justify-center rounded-full border',
                            selected ? 'border-brand-red bg-brand-red' : 'border-slate-300',
                          )}
                        >
                          {selected && <span className="h-1.5 w-1.5 rounded-full bg-white" />}
                        </span>
                        {option}
                      </button>
                    );
                  })}
                </div>
              ) : question.type === 'Essay' ? (
                <textarea
                  rows={4}
                  disabled={readOnly}
                  value={value}
                  onChange={(e) => setAnswer(question.id, e.target.value)}
                  className={fieldClass}
                  placeholder="Write your answer here…"
                />
              ) : (
                <input
                  disabled={readOnly}
                  value={value}
                  onChange={(e) => setAnswer(question.id, e.target.value)}
                  className={fieldClass}
                  placeholder={
                    question.type === 'Calculation'
                      ? 'Show your final answer'
                      : question.type === 'Fill in the gap'
                        ? 'Type the missing word or number'
                        : 'Type your answer'
                  }
                />
              )}
            </div>

            {revealAnswers && question.answer && (
              <p className="mt-2 text-[11px] text-emerald-700">
                Expected answer: <strong>{question.answer}</strong>
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
}
