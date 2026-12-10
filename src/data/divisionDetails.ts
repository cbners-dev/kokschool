export type DivisionDetail = {
  slug: 'nursery-primary' | 'high-school';
  name: string;
  shortName: string;
  levels: string;
  ages: string;
  accent: 'gold' | 'red';
  welcome: { role: string; name: string; message: string[] };
  overview: string[];
  curriculum: { title: string; items: string[] }[];
  approach: { icon: string; title: string; body: string }[];
  cocurricular: string[];
  assessment: string[];
  facilities: string[];
};

export const divisionDetails: Record<DivisionDetail['slug'], DivisionDetail> = {
  'nursery-primary': {
    slug: 'nursery-primary',
    name: 'King of Kings Nursery and Primary School',
    shortName: 'Nursery & Primary',
    levels: 'Nursery 1 – Primary 6',
    ages: 'Ages 2 – 11',
    accent: 'gold',
    welcome: {
      role: 'Head of Nursery and Primary School',
      name: 'Head of School',
      message: [
        'Welcome to King of Kings Nursery and Primary School — a place where curiosity is welcomed, confidence is built and every child is known by name.',
        'Our early years and primary programme balances strong academic foundations with play, creativity and character. We want children to love learning, to ask good questions and to treat others with kindness and respect.',
        'We work in close partnership with parents. When home and school pull together, children thrive — and that partnership is at the heart of everything we do.',
      ],
    },
    overview: [
      'King of Kings Nursery and Primary School provides a warm, structured and academically strong start to school life. Our dedicated early-years team supports each child’s social, emotional, physical and cognitive development through a balanced, child-centred programme.',
      'As children move through Kindergarten and into Primary, we build strong foundations in literacy, numeracy and critical thinking, while nurturing creativity, curiosity and good character.',
      'Small classes, caring teachers and a safe environment mean every child is seen, supported and stretched at the right level.',
    ],
    curriculum: [
      {
        title: 'Early Years (Nursery & Kindergarten)',
        items: [
          'Early literacy and phonics',
          'Numeracy and number sense',
          'Storytelling, rhymes and language play',
          'Creative arts, music and movement',
          'Structured play and social skills',
          'Discovery and sensory learning',
        ],
      },
      {
        title: 'Primary (Primary 1 – 6)',
        items: [
          'English Language and Literacy',
          'Mathematics',
          'Basic Science and Technology',
          'Social Studies and Civic Education',
          'Creative Arts and Music',
          'Physical and Health Education',
          'Computer Studies / ICT',
          'Bible Knowledge / Christian Religious Studies',
          'French (age-appropriate introduction)',
        ],
      },
    ],
    approach: [
      {
        icon: 'HeartHandshake',
        title: 'Nurturing relationships',
        body: 'Warm, consistent teaching and strong home–school communication help every child feel safe and valued.',
      },
      {
        icon: 'BookOpen',
        title: 'Strong foundations',
        body: 'A structured phonics, literacy and numeracy programme builds confident readers, writers and problem-solvers.',
      },
      {
        icon: 'Sparkles',
        title: 'Learning through play',
        body: 'Purposeful play, discovery and hands-on activities make learning joyful and memorable.',
      },
      {
        icon: 'Laptop',
        title: 'Digital confidence',
        body: 'Age-appropriate ICT introduces pupils to technology as a tool for learning and creativity.',
      },
      {
        icon: 'Users',
        title: 'Small-group attention',
        body: 'Teachers know each child’s strengths and needs, adapting support so no one is left behind.',
      },
      {
        icon: 'ShieldCheck',
        title: 'Safeguarding first',
        body: 'Child protection, supervision and a caring pastoral system underpin daily school life.',
      },
    ],
    cocurricular: [
      'Music and choir',
      'Creative arts and craft',
      'Sports and athletics',
      'Reading club and storytelling',
      'Cultural days and performances',
      'Educational excursions',
      'Chess and board games',
      'Community service projects',
    ],
    assessment: [
      'Continuous assessment across the term',
      'Classwork, projects and practical activities',
      'Termly examinations from the primary years',
      'Regular feedback to parents through the portal',
      'Parent–teacher conferences',
    ],
    facilities: [
      'Bright, child-friendly classrooms',
      'Early-years play and discovery areas',
      'Safe outdoor playground',
      'Reading corner and library',
      'ICT corner',
      'Creative arts space',
      'First-aid and pastoral support',
      'Secure, supervised campus',
    ],
  },

  'high-school': {
    slug: 'high-school',
    name: 'King of Kings International High School',
    shortName: 'International High School',
    levels: 'JSS 1 – SSS 3',
    ages: 'Ages 11 – 18',
    accent: 'red',
    welcome: {
      role: 'Principal, International High School',
      name: 'Principal',
      message: [
        'Welcome to King of Kings International High School — a community built on high expectations, genuine care and a belief that every young person has something valuable to contribute.',
        'Our academic programme prepares students thoroughly for WAEC, NECO and university, while our co-curricular and leadership opportunities help them discover their strengths and purpose.',
        'We are committed to forming young people of integrity, curiosity and courage — ready to serve and lead wherever they go.',
      ],
    },
    overview: [
      'King of Kings International High School offers a rigorous, future-focused secondary education across Junior Secondary (JSS 1–3) and Senior Secondary (SSS 1–3).',
      'Students explore a broad curriculum in the junior years before choosing a science, commercial or arts pathway in the senior years. Strong teaching, practical work and consistent assessment prepare them for national examinations and beyond.',
      'Beyond the classroom, students grow through leadership, entrepreneurship, clubs, sports and service — developing the confidence and character to thrive at university and in life.',
    ],
    curriculum: [
      {
        title: 'Junior Secondary (JSS 1 – 3)',
        items: [
          'English Language',
          'Mathematics',
          'Basic Science and Technology',
          'Business Studies',
          'Social Studies and Civic Education',
          'Computer Studies / ICT',
          'Agricultural Science',
          'Christian Religious Studies',
          'French',
          'Creative Arts',
          'Physical and Health Education',
        ],
      },
      {
        title: 'Senior Secondary — Science',
        items: [
          'English Language',
          'Mathematics',
          'Physics',
          'Chemistry',
          'Biology',
          'Further Mathematics',
          'Computer Science',
          'Civic Education',
        ],
      },
      {
        title: 'Senior Secondary — Commercial',
        items: [
          'English Language',
          'Mathematics',
          'Financial Accounting',
          'Commerce',
          'Economics',
          'Business Studies',
          'Civic Education',
        ],
      },
      {
        title: 'Senior Secondary — Arts',
        items: [
          'English Language',
          'Mathematics',
          'Literature in English',
          'Government',
          'History',
          'Christian Religious Studies',
          'French',
          'Civic Education',
        ],
      },
    ],
    approach: [
      {
        icon: 'Microscope',
        title: 'Practical, inquiry-led science',
        body: 'Well-equipped laboratories and regular practicals bring biology, chemistry and physics to life.',
      },
      {
        icon: 'Laptop',
        title: 'Digital and CBT-ready',
        body: 'ICT integration and computer-based testing build confidence for modern examinations and university life.',
      },
      {
        icon: 'Briefcase',
        title: 'Entrepreneurship',
        body: 'Students develop initiative, financial literacy and problem-solving through practical enterprise projects.',
      },
      {
        icon: 'GraduationCap',
        title: 'Exam & university preparation',
        body: 'Focused WAEC/NECO preparation, career guidance and university application support.',
      },
      {
        icon: 'Users',
        title: 'Leadership development',
        body: 'Prefectship, clubs and service opportunities help students lead with integrity and empathy.',
      },
      {
        icon: 'HeartHandshake',
        title: 'Pastoral care',
        body: 'Counselling, mentoring and strong teacher relationships support wellbeing alongside achievement.',
      },
    ],
    cocurricular: [
      'Student leadership and prefectship',
      'Debate and public speaking',
      'STEM and science clubs',
      'Entrepreneurship club',
      'Sports and athletics',
      'Music, drama and cultural societies',
      'Community service',
      'Excursions and competitions',
    ],
    assessment: [
      'Continuous assessment and terminal examinations',
      'Practical and project-based assessment',
      'Computer-based tests',
      'Mock examinations for WAEC/NECO preparation',
      'Report cards and parent–teacher conferences',
    ],
    facilities: [
      'Modern classrooms',
      'Science laboratories',
      'Computer laboratory',
      'Library and resource centre',
      'Sports facilities',
      'Creative arts and music spaces',
      'Counselling and pastoral support',
      'Secure campus',
    ],
  },
};
