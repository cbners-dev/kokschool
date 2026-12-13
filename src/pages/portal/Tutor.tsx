import { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpenCheck,
  Bot,
  Lightbulb,
  Loader2,
  Lock,
  Send,
  ShieldCheck,
  Sparkles,
  User,
} from 'lucide-react';
import { useAuthStore } from '@/store/useAuthStore';
import { fullName, useDataStore } from '@/store/useDataStore';
import { Badge, Panel } from '@/components/portal/ui';
import { levelForClass } from '@/lib/engagement';
import { useActiveDivision } from '@/lib/division';
import { askTutor } from '@/lib/tutorApi';
import { cn } from '@/lib/cn';

interface ChatMessage {
  id: string;
  role: 'student' | 'tutor';
  text: string;
  at: string;
}

type Level = 'nursery' | 'primary' | 'secondary';

interface Topic {
  keywords: string[];
  title: string;
  concept: string;
  steps: string[];
  example: string;
  practice: string[];
}

const topics: Topic[] = [
  {
    keywords: ['fraction', 'half', 'quarter', 'numerator', 'denominator'],
    title: 'Fractions',
    concept: 'A fraction shows equal parts of a whole. The bottom number tells you how many equal parts there are; the top number tells you how many parts you have.',
    steps: [
      'Look at the whole object and decide how many equal parts it is split into.',
      'Write that number at the bottom (the denominator).',
      'Count how many parts you are talking about and write that at the top (the numerator).',
      'Simplify by dividing the top and bottom by the same number.',
    ],
    example: 'If a pizza is cut into 8 equal slices and you eat 3, you have eaten 3/8 of the pizza.',
    practice: [
      'What is ½ of 12?',
      'Shade ¾ of a rectangle divided into four equal parts.',
      'Which is bigger: 2/5 or 3/5? Explain why.',
    ],
  },
  {
    keywords: ['simultaneous', 'equations', 'elimination', 'substitution'],
    title: 'Simultaneous equations',
    concept: 'Simultaneous equations are two or more equations that must be true at the same time. The solution is the pair of values that satisfies both.',
    steps: [
      'Label the equations (1) and (2).',
      'Decide whether elimination or substitution is easier.',
      'Eliminate one variable by adding or subtracting the equations.',
      'Solve for the remaining variable.',
      'Substitute that value back into one original equation to find the other variable.',
      'Check both answers in both equations.',
    ],
    example: 'For x + y = 7 and x − y = 1, add the equations: 2x = 8, so x = 4. Then y = 3.',
    practice: [
      'Solve x + y = 10 and x − y = 4.',
      'Solve 2x + y = 11 and x − y = 1.',
      'Explain why checking both equations matters.',
    ],
  },
  {
    keywords: ['quadratic', 'factorise', 'factorize', 'parabola', 'discriminant'],
    title: 'Quadratic equations',
    concept: 'A quadratic equation has the form ax² + bx + c = 0. Its graph is a parabola, and it can have two, one or no real solutions.',
    steps: [
      'Write the equation in the form ax² + bx + c = 0.',
      'Try factorising: find two numbers that multiply to ac and add to b.',
      'If factorising is difficult, use the quadratic formula.',
      'Solve for x and check by substitution.',
    ],
    example: 'x² − 5x + 6 = 0 factorises to (x − 2)(x − 3) = 0, so x = 2 or x = 3.',
    practice: [
      'Solve x² − 7x + 12 = 0.',
      'Find the discriminant of x² + 4x + 1 = 0.',
      'Sketch the graph of y = x² − 4.',
    ],
  },
  {
    keywords: ['photosynthesis', 'chlorophyll', 'leaf', 'plant food'],
    title: 'Photosynthesis',
    concept: 'Photosynthesis is how green plants make their own food using light energy, carbon dioxide and water. Oxygen is released as a by-product.',
    steps: [
      'Light is absorbed by chlorophyll in the chloroplasts.',
      'Carbon dioxide enters through the stomata and water is taken up by the roots.',
      'Light energy splits water and powers the reaction.',
      'Glucose is made and oxygen is released.',
    ],
    example: 'Carbon dioxide + water → glucose + oxygen, in the presence of light and chlorophyll.',
    practice: [
      'Name the gas released during photosynthesis.',
      'Explain why a plant kept in darkness may stop growing.',
      'Describe one way to test a leaf for starch.',
    ],
  },
  {
    keywords: ['noun', 'pronoun', 'adjective', 'verb', 'parts of speech'],
    title: 'Nouns and pronouns',
    concept: 'A noun names a person, place, thing or idea. A pronoun replaces a noun so we do not repeat it too often.',
    steps: [
      'Find the naming word — that is often the noun.',
      'Look for a word that replaces a noun, such as he, she, it, they or we.',
      'Check that the pronoun agrees with the noun it replaces.',
    ],
    example: 'In “Ada lost Ada’s book”, the second “Ada’s” can become “her”: “Ada lost her book.”',
    practice: [
      'Underline the nouns in: “The teacher gave the pupils a test.”',
      'Replace the repeated noun with a pronoun: “Chidi said Chidi was ready.”',
      'Write two sentences using “they” correctly.',
    ],
  },
  {
    keywords: ['motion', 'newton', 'force', 'laws of motion'],
    title: 'Laws of motion',
    concept: 'Newton’s laws explain how forces change the motion of objects: objects stay still or move steadily unless a force acts; force causes acceleration; every action has an equal and opposite reaction.',
    steps: [
      'Identify the object and all the forces acting on it.',
      'Decide whether the forces are balanced or unbalanced.',
      'Use F = ma when you need to link force, mass and acceleration.',
      'Remember that forces always come in pairs.',
    ],
    example: 'A footballer kicking a ball applies a force; the ball accelerates. The ball pushes back on the foot with an equal and opposite force.',
    practice: [
      'State Newton’s first law in your own words.',
      'A 2 kg object accelerates at 3 m/s². What force acts on it?',
      'Give one everyday example of action and reaction.',
    ],
  },
  {
    keywords: ['water cycle', 'evaporation', 'condensation', 'precipitation'],
    title: 'The water cycle',
    concept: 'Water moves around the Earth in a continuous cycle: it evaporates, condenses into clouds, falls as precipitation and collects again.',
    steps: [
      'The sun heats water in rivers, lakes and seas.',
      'Water turns into vapour and rises (evaporation).',
      'The vapour cools and forms clouds (condensation).',
      'Water falls as rain, hail or snow (precipitation).',
      'Water collects in rivers, lakes and the ground.',
    ],
    example: 'A puddle disappears after the sun comes out because the water has evaporated into the air.',
    practice: [
      'Name the stage when water turns into vapour.',
      'What happens when water vapour cools?',
      'Name two forms of precipitation.',
    ],
  },
  {
    keywords: ['comprehension', 'reading', 'passage', 'main idea'],
    title: 'Reading comprehension',
    concept: 'Comprehension means understanding what a passage says and why. Good readers look for the main idea, supporting details and the writer’s purpose.',
    steps: [
      'Skim the passage once to get the general idea.',
      'Read the questions before reading closely.',
      'Underline the words in the passage that answer each question.',
      'Answer in your own words where possible.',
      'Check that each answer actually answers the question.',
    ],
    example: 'If a question asks “Why did Ada help Mr Musa?”, look for the sentence that explains her reason — not just any sentence about Ada.',
    practice: [
      'Write the main idea of a paragraph in one sentence.',
      'Find one supporting detail for that main idea.',
      'Explain the writer’s purpose in a short passage.',
    ],
  },
  {
    keywords: ['cell', 'nucleus', 'mitochondria', 'biology'],
    title: 'Cells',
    concept: 'Cells are the basic building blocks of living things. Different parts of a cell have different jobs.',
    steps: [
      'Identify the type of cell: plant or animal.',
      'Name the parts you can see or that the question mentions.',
      'Match each part to its function.',
      'Explain how the parts work together.',
    ],
    example: 'The nucleus controls the cell, the mitochondria release energy, and the cell membrane controls what enters and leaves.',
    practice: [
      'Name two parts found in a plant cell but not an animal cell.',
      'What is the job of the nucleus?',
      'Why are cells called the building blocks of life?',
    ],
  },
  {
    keywords: ['electricity', 'circuit', 'current', 'voltage', 'resistance'],
    title: 'Electric circuits',
    concept: 'An electric circuit is a complete path through which current can flow. Current is measured in amperes, voltage in volts and resistance in ohms.',
    steps: [
      'Check that the circuit is complete.',
      'Identify the source, conductors and components.',
      'Use V = IR to relate voltage, current and resistance.',
      'Check units before calculating.',
    ],
    example: 'A 6 V battery connected to a 3 Ω resistor gives a current of 2 A, because I = V/R.',
    practice: [
      'What is the difference between current and voltage?',
      'Calculate the current when V = 12 V and R = 4 Ω.',
      'Draw a simple series circuit with a battery, bulb and switch.',
    ],
  },
];

const safetyWords = [
  'sex',
  'nude',
  'naked',
  'weapon',
  'gun',
  'kill',
  'drug',
  'suicide',
  'hate',
];

function safetyCheck(text: string): string | null {
  const lower = text.toLowerCase();
  if (safetyWords.some((word) => new RegExp(`\\b${word}\\b`).test(lower))) {
    return 'I cannot help with that topic. Please speak to a trusted adult, your teacher or the school counsellor. If you are worried about your safety, tell an adult you trust straight away.';
  }
  if (/[\w.+-]+@[\w-]+\.[\w.]+/.test(text) || /\b\d{10,}\b/.test(text)) {
    return 'Please do not share personal contact details in the tutor. Keep your full name, phone number, address and passwords private. Ask your question without personal information.';
  }
  if (/\b(instagram|snapchat|whatsapp|tiktok|telegram)\b/.test(lower)) {
    return 'I cannot help with social media or private messaging. This tutor is only for school learning. Please use the school’s approved channels for any concerns.';
  }
  return null;
}

function levelIntro(level: Level) {
  if (level === 'nursery') {
    return 'Let’s learn this with a simple picture in our minds. We will take one small step at a time.';
  }
  if (level === 'primary') {
    return 'Here is a clear explanation, with an example you can follow step by step.';
  }
  return 'Here is a structured explanation with the key ideas, method and a worked example.';
}

function buildResponse(question: string, level: Level): string {
  const safety = safetyCheck(question);
  if (safety) return safety;

  const lower = question.toLowerCase();

  if (/\b(do my homework|answer my assignment|give me the answers|write my essay)\b/.test(lower)) {
    return `I will not do your homework for you, because the learning happens when you try.\n\nHere is how I can help:\n1. Tell me what you have already tried.\n2. I will explain the method with a similar example.\n3. You can ask for a hint at any step.\n4. I can check your answer and explain any mistake.\n\nWhat is the question you are working on?`;
  }

  const topic = topics.find((item) => item.keywords.some((keyword) => lower.includes(keyword)));

  if (/\b(practice|quiz|questions?|test me)\b/.test(lower) && topic) {
    return `Let’s practise ${topic.title}.\n\n${topic.practice.map((item, index) => `${index + 1}. ${item}`).join('\n')}\n\nTry them in your notebook first. Then send me your answer to one question and I will check your reasoning.`;
  }

  if (/\b(hint|stuck|help me start)\b/.test(lower) && topic) {
    return `Here is a hint for ${topic.title}:\n\n${topic.steps[0]}\n\n${topic.steps[1]}\n\nTry that first, then tell me what you get.`;
  }

  if (topic) {
    return `${levelIntro(level)}\n\n${topic.title}\n\n${topic.concept}\n\nStep by step:\n${topic.steps.map((step, index) => `${index + 1}. ${step}`).join('\n')}\n\nExample: ${topic.example}\n\nPractice questions:\n${topic.practice.map((item) => `• ${item}`).join('\n')}\n\nWould you like a hint, another example, or practice questions?`;
  }

  if (/wrong answer|mistake|why did i get it wrong/.test(lower)) {
    return 'Let’s find the mistake together.\n\n1. Send me the question and the answer you gave.\n2. I will ask you to explain the step where you felt unsure.\n3. We will compare your method with the correct method.\n4. You will try a similar question to check that the idea is clear.\n\nRemember: a mistake is useful information, not a failure.';
  }

  return `${levelIntro(level)}\n\nI can help with Mathematics, English, Basic Science, Biology, Chemistry, Physics, reading comprehension and study skills.\n\nTo give you the best help:\n1. Tell me the subject and class topic.\n2. Write the exact question or the part you do not understand.\n3. Show me what you have tried so far.\n\nI will guide you towards understanding rather than simply giving you the answer.`;
}

const starterPrompts = [
  'Explain fractions to me.',
  'How do I solve simultaneous equations?',
  'Explain photosynthesis.',
  'What is the difference between a noun and a pronoun?',
  'Help me understand the laws of motion.',
  'Give me practice questions on the water cycle.',
];

export default function PortalTutor() {
  const user = useAuthStore((s) => s.user);
  const { students } = useDataStore();
  const [familyStudentId, setFamilyStudentId] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [asked, setAsked] = useState(0);
  const [pending, setPending] = useState(false);
  const [online, setOnline] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'tutor',
      text: 'Hello! I am your King of Kings study coach. I can explain a topic, give you a hint, or make practice questions. I will not write your homework for you — we will work it out together. What are you learning today?',
      at: new Date().toISOString(),
    },
  ]);
  const scrollRef = useRef<HTMLDivElement>(null);

  const isFamily = user?.role === 'PARENT' || user?.role === 'STUDENT';
  const { division: activeDivision, canSwitch } = useActiveDivision();
  const scopedStudents = useMemo(() => {
    if (!user) return [];
    if (isFamily)
      return students.filter(
        (s) => (user.linkedStudentIds ?? []).includes(s.id) && (!canSwitch || s.division === activeDivision),
      );
    return students.filter((s) => s.division === activeDivision);
  }, [students, user, isFamily, activeDivision, canSwitch]);

  const activeStudent = isFamily
    ? scopedStudents.find((s) => s.id === familyStudentId) ?? scopedStudents[0] ?? null
    : null;

  const level: Level = activeStudent ? levelForClass(activeStudent.className) : 'secondary';
  const dailyLimit = 12;
  const remaining = Math.max(0, dailyLimit - asked);

  const scrollToBottom = () => {
    window.setTimeout(() => {
      scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
    }, 50);
  };

  const sendMessage = async (text?: string) => {
    const value = (text ?? draft).trim().slice(0, 1000);
    if (!value || remaining <= 0 || pending) return;

    const stamp = Date.now();
    setMessages((current) => [
      ...current,
      { id: `m-${stamp}`, role: 'student', text: value, at: new Date().toISOString() },
    ]);
    setDraft('');
    setAsked((count) => count + 1);
    setPending(true);
    scrollToBottom();

    // Deterministic guardrails first, then the live tutor. If the server is
    // unavailable the built-in lesson guides answer instead, so the page keeps
    // working offline and during deployment.
    let reply = safetyCheck(value) ?? '';
    if (!reply) {
      const history = messages
        .filter((message) => message.id !== 'welcome')
        .slice(-6)
        .map((message) => ({ role: message.role, text: message.text }));
      const live = await askTutor(value, level, history);
      if (live) {
        reply = live.reply;
        setOnline(true);
      } else {
        reply = buildResponse(value, level);
      }
    }

    setMessages((current) => [
      ...current,
      { id: `m-${stamp}-t`, role: 'tutor', text: reply, at: new Date().toISOString() },
    ]);
    setPending(false);
    scrollToBottom();
  };

  if (!user) return null;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-bold text-brand-ink">AI-powered personal tutor</h1>
        <p className="mt-1 text-sm text-slate-500">
          A patient study coach that adjusts its explanations to your class level — and never does the homework for you.
        </p>
      </div>

      {isFamily && scopedStudents.length > 1 && (
        <div className="flex flex-wrap gap-2">
          {scopedStudents.map((student) => (
            <button
              key={student.id}
              type="button"
              onClick={() => setFamilyStudentId(student.id)}
              className={cn(
                'rounded-full border px-3 py-1.5 text-[11px] font-semibold transition-colors',
                (activeStudent?.id ?? '') === student.id
                  ? 'border-brand-red bg-brand-red text-white'
                  : 'border-black/10 bg-white text-slate-500 hover:border-brand-red/40 hover:text-brand-red',
              )}
            >
              {fullName(student)} · {student.className}
            </button>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1.25fr_0.75fr]">
        <Panel
          title="Study conversation"
          description={
            activeStudent
              ? `${fullName(activeStudent)} · ${activeStudent.className} · ${level} level`
              : `Previewing the ${level} tutor experience`
          }
          action={
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={online ? 'emerald' : 'slate'}>{online ? 'Live AI' : 'Offline guides'}</Badge>
              <Badge tone={remaining > 0 ? 'emerald' : 'rose'}>{remaining} of {dailyLimit} questions left today</Badge>
            </div>
          }
          bodyClassName="p-0"
        >
          <div ref={scrollRef} className="max-h-[460px] space-y-3 overflow-y-auto p-4">
            {messages.map((message) => (
              <div key={message.id} className={cn('flex gap-3', message.role === 'student' && 'flex-row-reverse')}>
                <span
                  className={cn(
                    'flex h-8 w-8 shrink-0 items-center justify-center rounded-xl',
                    message.role === 'tutor' ? 'bg-brand-ink text-brand-gold' : 'bg-brand-gold/25 text-brand-gold-dark',
                  )}
                >
                  {message.role === 'tutor' ? <Bot className="h-4 w-4" /> : <User className="h-4 w-4" />}
                </span>
                <div
                  className={cn(
                    'max-w-[85%] rounded-2xl px-4 py-3 text-[12px] leading-6',
                    message.role === 'tutor'
                      ? 'bg-slate-50 text-slate-700'
                      : 'bg-brand-red text-white',
                  )}
                >
                  <p className="whitespace-pre-line">{message.text}</p>
                  <p className={cn('mt-1 text-[9px]', message.role === 'tutor' ? 'text-slate-400' : 'text-white/60')}>
                    {new Date(message.at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}
                  </p>
                </div>
              </div>
            ))}

            {pending && (
              <div className="flex gap-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-brand-ink text-brand-gold">
                  <Bot className="h-4 w-4" />
                </span>
                <div className="flex items-center gap-2 rounded-2xl bg-slate-50 px-4 py-3 text-[12px] text-slate-400">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" /> Thinking…
                </div>
              </div>
            )}
          </div>

          <div className="border-t border-black/5 p-4">
            <div className="mb-2 flex flex-wrap gap-1.5">
              {starterPrompts.slice(0, 3).map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => sendMessage(prompt)}
                  disabled={remaining <= 0 || pending}
                  className="rounded-full border border-black/10 bg-white px-2.5 py-1 text-[10px] font-semibold text-slate-500 hover:border-brand-red/40 hover:text-brand-red disabled:opacity-50"
                >
                  {prompt}
                </button>
              ))}
            </div>
            <div className="flex gap-2">
              <input
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    sendMessage();
                  }
                }}
                disabled={remaining <= 0 || pending}
                placeholder={remaining > 0 ? 'Ask about a topic, or paste a question you are stuck on…' : 'Daily question limit reached. Continue tomorrow.'}
                className="flex-1 rounded-xl border border-black/10 bg-white px-3.5 py-2.5 text-sm text-brand-ink outline-none placeholder:text-slate-300 focus:border-brand-red focus:ring-2 focus:ring-brand-red/15 disabled:bg-slate-50"
              />
              <button
                type="button"
                onClick={() => sendMessage()}
                disabled={!draft.trim() || remaining <= 0 || pending}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-red text-white hover:bg-brand-red-dark disabled:cursor-not-allowed disabled:opacity-40"
                aria-label="Send message"
              >
                <Send className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-2 flex items-center gap-1.5 text-[10px] text-slate-400">
              <Lock className="h-3 w-3" /> Child-safety filters are active. The tutor will not collect personal details or give final homework answers.
            </p>
          </div>
        </Panel>

        <div className="space-y-5">
          <Panel title="How the tutor helps" description="Guided learning, not answer-giving.">
            <div className="space-y-2.5">
              {[
                { icon: BookOpenCheck, title: 'Explain a concept', text: 'Clear explanations adjusted for nursery, primary or secondary level.' },
                { icon: Lightbulb, title: 'Give a hint', text: 'A small nudge when you are stuck, without taking the thinking away.' },
                { icon: Sparkles, title: 'Generate practice', text: 'New questions on the same topic so you can check your understanding.' },
                { icon: ShieldCheck, title: 'Stay safe', text: 'No personal details, no inappropriate topics, and a clear route to a trusted adult.' },
              ].map((item) => (
                <div key={item.title} className="flex items-start gap-3 rounded-xl border border-black/5 p-3">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-gold/20 text-brand-gold-dark">
                    <item.icon className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="text-[11px] font-bold text-brand-ink">{item.title}</p>
                    <p className="mt-0.5 text-[10px] leading-5 text-slate-500">{item.text}</p>
                  </div>
                </div>
              ))}
            </div>
          </Panel>

          <Panel title="Topics I can help with" description="Ask in your own words.">
            <div className="flex flex-wrap gap-1.5">
              {[
                'Fractions',
                'Simultaneous equations',
                'Quadratics',
                'Photosynthesis',
                'Nouns & pronouns',
                'Laws of motion',
                'Water cycle',
                'Comprehension',
                'Cells',
                'Electric circuits',
              ].map((topic) => (
                <button
                  key={topic}
                  type="button"
                  onClick={() => sendMessage(`Explain ${topic} to me.`)}
                  disabled={remaining <= 0 || pending}
                  className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-semibold text-slate-600 hover:bg-brand-gold/20 hover:text-brand-gold-dark disabled:opacity-50"
                >
                  {topic}
                </button>
              ))}
            </div>
            <p className="mt-3 rounded-xl bg-slate-50 p-3 text-[10px] leading-5 text-slate-500">
              {topics.length} topic guides loaded. For other subjects, describe the topic and I will guide you through a method.
            </p>
          </Panel>

          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4">
            <p className="flex items-center gap-2 text-[11px] font-bold text-amber-800">
              <AlertTriangle className="h-4 w-4" /> Learning assistant — not a replacement for class
            </p>
            <p className="mt-1 text-[10px] leading-5 text-amber-700">
              This tutor supports classroom teaching. It does not mark official work, give final answers or replace a teacher. If something feels wrong or unsafe, tell a trusted adult.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
