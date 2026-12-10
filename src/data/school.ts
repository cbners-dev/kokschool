/**
 * Central content model for the public website.
 *
 * Everything here is intentionally editable in one place so the school can
 * update copy without touching layouts. Items marked PLACEHOLDER should be
 * replaced with verified school information before launch.
 */

export const school = {
  name: 'King of Kings International City Schools',
  shortName: 'King of Kings',
  initials: 'KOK',
  tagline: 'Two schools. One family. A world of opportunity.',
  intro:
    'King of Kings International City Schools is a modern international school community made up of two distinct but connected divisions — King of Kings Nursery and Primary School, and King of Kings International High School.',
  // PLACEHOLDER: replace with the school's verified contact details and address.
  contact: {
    address: 'King of Kings International City Schools, Nigeria',
    phone: '+234 (0) 000 000 0000',
    email: 'info@kingofkings.sch.ng',
    admissionsEmail: 'admissions@kingofkings.sch.ng',
    hours: 'Monday – Friday, 7:30 AM – 4:00 PM',
  },
  socials: [
    { label: 'Facebook', href: '#' },
    { label: 'Instagram', href: '#' },
    { label: 'X (Twitter)', href: '#' },
    { label: 'YouTube', href: '#' },
  ],
} as const;

export const divisions = [
  {
    slug: 'nursery-primary',
    name: 'King of Kings Nursery and Primary School',
    shortName: 'Nursery & Primary',
    levels: 'Nursery 1 – Primary 6',
    ages: 'Ages 2 – 11',
    accent: 'gold',
    summary:
      'A warm, playful and academically strong foundation where curiosity is celebrated, confidence is built, and every child is known by name.',
    highlights: [
      'Nursery, Kindergarten and Primary education',
      'Phonics, numeracy and early literacy programme',
      'Creative arts, music and structured play',
      'ICT and digital learning from the early years',
      'Safe, caring and child-centred environment',
      'Strong home–school partnership',
    ],
  },
  {
    slug: 'high-school',
    name: 'King of Kings International High School',
    shortName: 'International High School',
    levels: 'JSS 1 – SSS 3',
    ages: 'Ages 11 – 18',
    accent: 'red',
    summary:
      'A rigorous, future-focused secondary education that prepares young people for WAEC, NECO, university and purposeful leadership.',
    highlights: [
      'Junior Secondary (JSS 1–3) and Senior Secondary (SSS 1–3)',
      'Science, arts and commercial pathways',
      'Well-equipped science and computer laboratories',
      'Entrepreneurship and leadership development',
      'Career guidance and university preparation',
      'Clubs, sports and student leadership',
    ],
  },
] as const;

export type DivisionSlug = (typeof divisions)[number]['slug'];

export const whyChoose = [
  {
    icon: 'GraduationCap',
    title: 'Academic excellence',
    body: 'A carefully sequenced curriculum, high expectations and consistent assessment that help every learner reach their full potential.',
  },
  {
    icon: 'HeartHandshake',
    title: 'Character and values',
    body: 'Respect, integrity, responsibility and service are woven into daily school life — not added on as an afterthought.',
  },
  {
    icon: 'Users',
    title: 'Small, supportive classes',
    body: 'Personal attention and strong teacher–pupil relationships mean no child is left behind or overlooked.',
  },
  {
    icon: 'Laptop',
    title: 'Digital-first learning',
    body: 'A modern digital school platform connects parents, students and teachers with results, fees, attendance and learning resources.',
  },
  {
    icon: 'Globe2',
    title: 'International outlook',
    body: 'A broad, globally minded education grounded in strong Nigerian and Christian values.',
  },
  {
    icon: 'ShieldCheck',
    title: 'Safe and secure',
    body: 'Child protection, safeguarding and secure digital systems protect every member of our community.',
  },
] as const;

export const stats = [
  { value: '2', label: 'School divisions' },
  { value: 'Nursery–SSS 3', label: 'Full learning journey' },
  { value: '1', label: 'Connected family' },
  { value: '24/7', label: 'Parent portal access' },
] as const;

export const leadership = [
  {
    role: 'Head of Nursery and Primary School',
    name: 'Head of School',
    message:
      'At King of Kings Nursery and Primary School, we believe the early years shape a lifetime. Our teachers create a nurturing, stimulating environment where children feel safe to explore, ask questions and grow in confidence. We partner closely with parents so that every child is supported at school and at home.',
  },
  {
    role: 'Principal, International High School',
    name: 'Principal',
    message:
      'Our high school is built on high expectations and genuine care. We prepare students not only for examinations such as WAEC and NECO, but for university, work and leadership. Through strong academics, mentoring and co-curricular life, we help young people discover their purpose and pursue it with excellence.',
  },
] as const;

export const news = [
  {
    slug: 'new-academic-session',
    title: 'A warm welcome to the new academic session',
    category: 'School News',
    date: '2026-09-08',
    excerpt:
      'We are delighted to welcome new and returning families to King of Kings International City Schools for a new session of learning, growth and community.',
  },
  {
    slug: 'science-fair-highlights',
    title: 'High School science fair showcases student innovation',
    category: 'Achievements',
    date: '2026-06-21',
    excerpt:
      'From renewable energy models to water filtration projects, our students impressed judges with thoughtful, practical solutions to real-world problems.',
  },
  {
    slug: 'reading-week-primary',
    title: 'Reading Week brings stories to life in the Primary School',
    category: 'Primary School',
    date: '2026-05-16',
    excerpt:
      'Costume parades, storytelling and a book swap turned our primary campus into a celebration of reading and imagination.',
  },
  {
    slug: 'graduation-2026',
    title: 'Celebrating our graduating class of 2026',
    category: 'Events',
    date: '2026-07-12',
    excerpt:
      'We marked the graduation of our senior students with a ceremony honouring academic achievement, service and leadership.',
  },
] as const;

export const events = [
  {
    title: 'Open Day & Campus Tour',
    date: '2026-09-26',
    time: '9:00 AM – 1:00 PM',
    location: 'Main Campus',
    description:
      'Meet our teachers, tour our facilities and discover what makes King of Kings a special place to learn.',
  },
  {
    title: 'Parent–Teacher Conference',
    date: '2026-10-10',
    time: '10:00 AM – 3:00 PM',
    location: 'Both Divisions',
    description:
      'A dedicated day for parents to meet subject teachers and discuss progress, wellbeing and next steps.',
  },
  {
    title: 'Inter-House Sports Festival',
    date: '2026-11-14',
    time: '8:00 AM – 4:00 PM',
    location: 'Sports Field',
    description:
      'A full day of athletics, house spirit, teamwork and family fun for the whole school community.',
  },
  {
    title: 'Christmas Carol & Cultural Day',
    date: '2026-12-12',
    time: '11:00 AM – 3:00 PM',
    location: 'School Hall',
    description:
      'Music, drama and cultural performances celebrating the season and the diversity of our community.',
  },
] as const;

export const galleryCategories = [
  'School environment',
  'Classrooms',
  'Teaching & learning',
  'Nursery & Kindergarten',
  'Primary school',
  'High school',
  'Sports',
  'Cultural activities',
  'Excursions',
  'Graduation',
  'Awards & achievements',
  'Special events',
] as const;

export const facilities = [
  {
    icon: 'School',
    title: 'Modern classrooms',
    body: 'Bright, well-ventilated learning spaces designed for focus, collaboration and hands-on activity.',
  },
  {
    icon: 'FlaskConical',
    title: 'Science laboratories',
    body: 'Purpose-built laboratories for biology, chemistry and physics practicals.',
  },
  {
    icon: 'Monitor',
    title: 'Computer laboratories',
    body: 'Up-to-date ICT suites supporting coding, digital literacy and computer-based testing.',
  },
  {
    icon: 'Library',
    title: 'Library & resource centre',
    body: 'A calm reading and research environment with print and digital resources.',
  },
  {
    icon: 'PlayCircle',
    title: 'Playgrounds & sports',
    body: 'Safe outdoor play areas and sports facilities that keep learners active and healthy.',
  },
  {
    icon: 'HeartPulse',
    title: 'Health & wellbeing',
    body: 'First-aid support and a strong pastoral care system focused on pupil wellbeing.',
  },
  {
    icon: 'ShieldCheck',
    title: 'Secure campus',
    body: 'Controlled access, visitor screening and safeguarding procedures across the campus.',
  },
  {
    icon: 'Bus',
    title: 'School transport',
    body: 'Optional supervised transport on selected routes, subject to availability.',
  },
] as const;

export const policies = [
  'School rules and regulations',
  'Student code of conduct',
  'Parent handbook',
  'Admission policy',
  'Academic calendar',
  'Examination policy',
  'Attendance policy',
  'Child safeguarding policy',
  'Anti-bullying policy',
  'School fees policy',
  'Uniform requirements',
] as const;

export const faqs = [
  {
    q: 'How do I apply for admission?',
    a: 'Complete the online application, upload the required documents and pay the application fee. Our admissions team will review your application and contact you about the next steps, including any assessment or interview.',
  },
  {
    q: 'Which classes do you accept?',
    a: 'The Nursery and Primary School accepts children from Nursery 1 through Primary 6. The International High School accepts students into JSS 1–3 and SSS 1–3, subject to placement assessment and available spaces.',
  },
  {
    q: 'What documents are required?',
    a: 'Typically: the child’s birth certificate, passport photographs, previous school records or transfer certificate, and a completed medical/emergency contact form. The exact checklist is confirmed after your application is received.',
  },
  {
    q: 'Can I pay school fees online?',
    a: 'Yes. Once your child is enrolled, you can view fees, pay securely online and download receipts from the Parent Portal. Payments are processed through trusted Nigerian payment providers.',
  },
  {
    q: 'Do you offer school transport?',
    a: 'Optional school transport is available on selected routes, subject to availability. Please contact the school office for current routes and fees.',
  },
  {
    q: 'How do parents stay informed?',
    a: 'Parents receive announcements, results, attendance updates and fee statements through the Parent Portal, as well as email and SMS notifications where configured.',
  },
] as const;

export const testimonials = [
  {
    quote:
      'The teachers know my daughter as an individual. She has grown in confidence and loves going to school every morning.',
    author: 'Parent',
    detail: 'Primary School',
  },
  {
    quote:
      'The parent portal makes it easy to keep track of results, attendance and fees. I always know exactly where things stand.',
    author: 'Parent',
    detail: 'High School',
  },
  {
    quote:
      'Our son has been stretched academically and supported pastorally. The school genuinely cares about the whole child.',
    author: 'Parent',
    detail: 'High School',
  },
  {
    quote:
      'From the nursery to the primary years, the environment is warm, structured and full of opportunities to explore.',
    author: 'Parent',
    detail: 'Nursery & Primary',
  },
] as const;

export const admissionSteps = [
  {
    step: '01',
    title: 'Enquire & visit',
    body: 'Contact our admissions team or book a campus tour to learn more about the school and the right division for your child.',
  },
  {
    step: '02',
    title: 'Apply online',
    body: 'Submit the online application with your child’s details, your contact information and the required documents.',
  },
  {
    step: '03',
    title: 'Assessment & interview',
    body: 'Depending on the class, your child may be invited for an age-appropriate assessment or informal interview.',
  },
  {
    step: '04',
    title: 'Offer & acceptance',
    body: 'Successful applicants receive an offer. Accept by paying the acceptance fee and completing enrolment.',
  },
  {
    step: '05',
    title: 'Join the family',
    body: 'Receive your child’s admission letter, uniform and resumption information, and portal access for parents.',
  },
] as const;

export const admissionRequirements = [
  'Completed online application form',
  'Child’s birth certificate',
  'Recent passport photographs',
  'Previous school records or transfer certificate (where applicable)',
  'Completed medical and emergency contact form',
  'Any additional documents requested by the admissions team',
] as const;

export const alumniContent = {
  intro:
    'Our alumni are part of the King of Kings family for life. Stay connected, share your story and inspire the next generation.',
  benefits: [
    'Join the alumni register and update your contact details',
    'Share achievements, milestones and career news',
    'Receive invitations to alumni events and school celebrations',
    'Mentor current students and speak at career events',
    'Reconnect with classmates and teachers',
  ],
  career: [
    'University and scholarship guidance',
    'Career talks and mentorship',
    'Entrepreneurship and vocational pathways',
    'Internship and volunteering opportunities',
  ],
} as const;

export const navLinks = [
  { label: 'Home', href: '/' },
  { label: 'About', href: '/about' },
  { label: 'Nursery & Primary', href: '/nursery-primary' },
  { label: 'High School', href: '/high-school' },
  { label: 'Admissions', href: '/admissions' },
  { label: 'School Life', href: '/gallery' },
  { label: 'News & Events', href: '/news' },
  { label: 'Contact', href: '/contact' },
] as const;
