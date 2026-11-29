export interface WhatIDoItem {
  id: string;
  index: string;
  title: string;
  subtitle: string;
  description: string;
  tags: string[];
  accentColor: string;
  mode: number;
}

export interface ProjectItem {
  id: string;
  index: string;
  title: string;
  year: string;
  category: string;
  role: string;
  description: string;
  highlights: string[];
  stack: string[];
  link: string;
  image: string;
  accent: string;
}

export interface ProcessStep {
  index: string;
  title: string;
  summary: string;
}

export interface TechDomain {
  id: string;
  label: string;
  items: string[];
}

export interface LabExperiment {
  id: string;
  title: string;
  tag: string;
  mode: number;
  description: string;
}

export interface BeyondItem {
  id: string;
  index: string;
  title: string;
  subtitle: string;
  description: string;
  accent: string;
}

export interface SocialLink {
  index: string;
  label: string;
  handle: string;
  tagline: string;
  marqueeText: string;
  accent: string;
  href: string;
  type: 'email' | 'linkedin' | 'instagram' | 'twitter';
}

export const TOTAL_FRAMES = 293;

export const HERO_BEATS = [
  {
    id: 'beat-intro',
    eyebrow: '01 // CREATIVE TECHNOLOGIST',
    titleLead: 'Nayan',
    titleItalic: 'Narke',
    note: 'I imagine. I design. I build. I create. I explore.',
  },
  {
    id: 'beat-deconstruct',
    eyebrow: '02 // THE INTERSECTION',
    titleLead: 'Tech, Design',
    titleItalic: '& AI.',
    subtitle:
      'Working across technology, design, AI, creativity, and business—turning raw ideas into meaningful digital experiences.',
  },
  {
    id: 'beat-neural',
    eyebrow: '03 // BEYOND CODE',
    titleLead: 'Meaningful',
    titleItalic: 'Architecture.',
    subtitle:
      "Technology isn't just about writing code. It's about understanding problems, thinking creatively, and crafting what lasts.",
  },
  {
    id: 'beat-awakened',
    eyebrow: '04 // ENTER THE WORLD',
    titleLead: 'Always',
    titleItalic: 'in motion.',
    subtitle:
      'Scroll down to explore the neural core, 9 disciplines, 6 shipped flagships, process, and creative lab.',
  },
];

export const ABOUT_MANIFESTO = [
  "I'm Nayan Narke, a Creative Technologist passionate about transforming ideas into functional, creative and meaningful digital experiences.",
  'My work spans frontend development, backend systems, UI/UX design, databases, AI integrations, video production, digital marketing and product development.',
  'I enjoy being involved in the complete journey of a product — from understanding an idea and designing its experience to building the technology, integrating systems, creating content and bringing it to people.',
  "I don't like limiting creativity to a single discipline. I enjoy connecting different disciplines to make ideas happen.",
];

export const ABOUT_CORES = [
  {
    id: 'craft',
    index: '01',
    label: 'FULL PRODUCT JOURNEY',
    title: 'Idea to Launch',
    desc: 'From framing user journeys and designing interfaces to engineering full-stack systems, content, and go-to-market execution.',
    shaderColor: '#D95D24',
    shaderFreq: 1.85,
    shaderAmp: 0.24,
  },
  {
    id: 'systems',
    index: '02',
    label: 'SYSTEMS & AI',
    title: 'Connected Intelligence',
    desc: 'Bridging React, Node/PHP, SQL databases, OpenAI & Gemini APIs, and automated workflows into cohesive software ecosystems.',
    shaderColor: '#E5A03D',
    shaderFreq: 2.35,
    shaderAmp: 0.30,
  },
  {
    id: 'story',
    index: '03',
    label: 'MOTION & MARKETING',
    title: 'Stories that Scale',
    desc: 'Crafting videos, visual campaigns, and digital communication that carry products out of the lab and into people’s hands.',
    shaderColor: '#2E9E6B',
    shaderFreq: 1.45,
    shaderAmp: 0.19,
  },
  {
    id: 'explore',
    index: '04',
    label: 'CONTINUOUS EVOLUTION',
    title: 'Restless Curiosity',
    desc: 'Constantly learning, experimenting with emerging AI and WebGL tools, and finding sharper ways to elevate every detail.',
    shaderColor: '#C84B61',
    shaderFreq: 2.75,
    shaderAmp: 0.35,
  },
];

export const WHAT_I_DO: WhatIDoItem[] = [
  {
    id: 'uiux',
    index: '01',
    title: 'UI/UX Design',
    subtitle: 'Intuitive Journeys & Interaction',
    description:
      'Designing intuitive, modern and visually engaging digital experiences. Focusing on user journeys, interface clarity, usability, and making complex ideas effortless.',
    tags: ['User Journeys', 'Interface Systems', 'Usability'],
    accentColor: '#D95D24',
    mode: 1,
  },
  {
    id: 'frontend',
    index: '02',
    title: 'Frontend Development',
    subtitle: 'Animations, 3D & Responsive Web',
    description:
      'Building responsive, interactive and visually engaging websites using modern frontend technologies, GSAP choreography, and real-time 3D WebGL experiences.',
    tags: ['React.js', 'GSAP', 'Three.js'],
    accentColor: '#1E1D1B',
    mode: 0,
  },
  {
    id: 'backend',
    index: '03',
    title: 'Backend Development',
    subtitle: 'APIs, Auth & Business Logic',
    description:
      'Developing resilient backend systems, REST APIs, authentication layers, role-based admin panels, and custom server-side business logic.',
    tags: ['PHP & Node.js', 'REST APIs', 'RBAC & Auth'],
    accentColor: '#2E7D5B',
    mode: 3,
  },
  {
    id: 'database',
    index: '04',
    title: 'Database & Systems',
    subtitle: 'Structured Data & Integration',
    description:
      'Designing normalized database architectures, managing relational data in MySQL & Oracle, and connecting decoupled parts of software systems cleanly.',
    tags: ['MySQL', 'Oracle / PL/SQL', 'System Architecture'],
    accentColor: '#3B6FD9',
    mode: 0,
  },
  {
    id: 'ai',
    index: '05',
    title: 'AI & AI Integration',
    subtitle: 'APIs, Workflows & Synthesis',
    description:
      'Experimenting with OpenAI & Gemini APIs, building AI-assisted workflows, prompt engineering, and embedding intelligence directly into digital products.',
    tags: ['OpenAI & Gemini', 'AI Workflows', 'Prompt Engineering'],
    accentColor: '#D95D24',
    mode: 3,
  },
  {
    id: 'creative-tech',
    index: '06',
    title: 'Creative Technology',
    subtitle: 'Code × 3D × Motion × Play',
    description:
      'Combining design, code, shaders, 3D graphics, AI, and lateral creative thinking to build unforgettable experiential websites.',
    tags: ['WebGL Shaders', 'Interactive Canvas', 'Experimental UI'],
    accentColor: '#B84A27',
    mode: 1,
  },
  {
    id: 'video',
    index: '07',
    title: 'Video Production & Editing',
    subtitle: 'Traditional & AI Video Storytelling',
    description:
      'Creating high-impact videos, visual stories, promotional reels, and creative motion pieces using both cinema post-production and AI video pipelines.',
    tags: ['Video Editing', 'Promotional Reels', 'AI Video Gen'],
    accentColor: '#9E3852',
    mode: 2,
  },
  {
    id: 'marketing',
    index: '08',
    title: 'Digital Marketing & Content',
    subtitle: 'Communication & Campaigns',
    description:
      'Driving digital communication, content strategy, social creatives, campaign concepts, and audience engagement that turn attention into momentum.',
    tags: ['Content Strategy', 'Social Creatives', 'Campaigns'],
    accentColor: '#2E7D5B',
    mode: 2,
  },
  {
    id: 'product',
    index: '09',
    title: 'Product Development',
    subtitle: 'End-to-End Venture Execution',
    description:
      'Transforming raw ideas into functional digital products by uniting design, full-stack engineering, creative storytelling, and business strategy.',
    tags: ['0-to-1 Execution', 'Tech × Business', 'Product Launch'],
    accentColor: '#D95D24',
    mode: 3,
  },
];

export const PROJECTS: ProjectItem[] = [
  {
    id: 'sansun',
    index: '01',
    title: 'Sansun Fitness',
    year: '2025',
    category: 'Fitness Infrastructure & Commerce',
    role: 'Full-Stack Web & Admin Architecture',
    description:
      'Digital presence for a business specializing in fitness equipment, commercial gym solutions, outdoor fitness infrastructure, and sports facilities.',
    highlights: [
      'Product & Solution Catalog Architecture',
      'Custom PHP/MySQL Admin Management',
      'UI/UX & API Integration',
    ],
    stack: ['React.js', 'PHP', 'MySQL', 'API Integration', 'UI/UX'],
    link: 'https://sansunfitness.in/',
    image: '/projects/sansun.webp',
    accent: '#84CC16',
  },
  {
    id: 'naturatecus',
    index: '02',
    title: 'Apna Naturatecus',
    year: '2025',
    category: 'Engineering & Industrial Solutions',
    role: 'Frontend, Backend & Admin Build',
    description:
      'A business website designed to present engineering products, machinery solutions, information, and a streamlined digital experience for the brand.',
    highlights: [
      'Clean Brand & Solution Architecture',
      'Custom Backend & Admin Controls',
      'Database-Driven Content Structure',
    ],
    stack: ['React.js', 'PHP', 'MySQL', 'Backend', 'Admin Panel'],
    link: 'https://naturatecus.com/',
    image: '/projects/naturatecus.webp',
    accent: '#22C55E',
  },
  {
    id: 'dvglobal',
    index: '03',
    title: 'DV Global Management',
    year: '2025',
    category: 'Global Workforce & Corporate Web',
    role: 'Web Engineering & Deployment',
    description:
      'Modern corporate digital presence for DV Global Resource Management—focused on a streamlined platform, clarity, and authoritative workforce positioning.',
    highlights: [
      'Streamlined Corporate Architecture',
      'Responsive Frontend Implementation',
      'Production Deployment & Hosting',
    ],
    stack: ['Website Dev', 'Frontend', 'Digital Experience', 'Deployment'],
    link: 'https://dvglobalmgmt.com/',
    image: '/projects/dvglobal.webp',
    accent: '#E5A03D',
  },
  {
    id: 'techspark',
    index: '04',
    title: 'Techspark Software',
    year: '2024',
    category: 'Software & Technology Solutions',
    role: 'Software Developer & Creative Execution',
    description:
      'Software and technology company delivering digital solutions—where my work spans software development, web engineering, creative content, marketing, and client communication.',
    highlights: [
      'Full-Cycle Software & Web Delivery',
      'Client Communication & Marketing',
      'Creative Content & Product Execution',
    ],
    stack: ['Software Dev', 'Digital Marketing', 'Web Dev', 'Product Ops'],
    link: 'https://techsparksoftware.com/',
    image: '/projects/techspark.webp',
    accent: '#2E9E6B',
  },
  {
    id: 'vanlink',
    index: '05',
    title: 'VanLink',
    year: '2025',
    category: 'Smart School Transport Platform',
    role: 'Product, Marketing & Web Lead',
    description:
      'A school transportation technology platform connecting van Captains and parents via live tracking, trip updates, notifications, and fleet management.',
    highlights: [
      'Live Tracking & Trip Notifications',
      'Product Communication & Campaigns',
      'Creative Direction & Business Execution',
    ],
    stack: ['Product Dev', 'Digital Marketing', 'Web Dev', 'Creative Direction'],
    link: 'https://vanlink.in/',
    image: '/projects/vanlink.webp',
    accent: '#F59E0B',
  },
];

export const TECH_DOMAINS: TechDomain[] = [
  {
    id: 'frontend',
    label: 'Frontend',
    items: ['React.js', 'JavaScript', 'HTML5', 'CSS3', 'GSAP', 'Three.js'],
  },
  {
    id: 'backend',
    label: 'Backend',
    items: ['PHP', 'Node.js', 'REST APIs', 'Authentication', 'CRUD Systems', 'Role-Based Access Control'],
  },
  {
    id: 'database',
    label: 'Database',
    items: ['MySQL', 'Oracle', 'PL/SQL'],
  },
  {
    id: 'ai',
    label: 'AI',
    items: [
      'OpenAI APIs',
      'Gemini APIs',
      'AI Integration',
      'Prompt Engineering',
      'AI Workflows',
      'AI-Assisted Content Creation',
    ],
  },
  {
    id: 'creative',
    label: 'Design & Creative',
    items: [
      'UI/UX Design',
      'Visual Design',
      'Video Editing',
      'Video Production',
      'Storytelling',
      'AI Image Generation',
      'AI Video Generation',
    ],
  },
  {
    id: 'infra',
    label: 'Deployment & Infra',
    items: ['Vercel', 'cPanel', 'Web Hosting', 'API Integration', 'Git', 'Deployment & Maintenance'],
  },
];

export const PROCESS_STEPS: ProcessStep[] = [
  {
    index: '01',
    title: 'IDEA',
    summary:
      'Every project begins with an idea, a problem or an opportunity. Understanding the purpose behind it comes before thinking about the solution.',
  },
  {
    index: '02',
    title: 'THINK',
    summary:
      'Exploring concepts, possibilities, user journeys, technology stacks, and how the idea can be transformed into something practical.',
  },
  {
    index: '03',
    title: 'DESIGN',
    summary:
      'Turning raw concepts into visual experiences, intentional typography, interfaces, layouts, prototypes, and tactile interactions.',
  },
  {
    index: '04',
    title: 'BUILD',
    summary:
      'Developing the frontend, backend, REST APIs, relational database structures, and custom logic required to bring the idea to life.',
  },
  {
    index: '05',
    title: 'CONNECT',
    summary:
      'Integrating external services, data pipelines, AI models, and hosting infrastructure so every moving component works together seamlessly.',
  },
  {
    index: '06',
    title: 'CREATE',
    summary:
      'Producing visuals, videos, promotional content, stories, and creative assets that communicate the product and its purpose.',
  },
  {
    index: '07',
    title: 'LAUNCH',
    summary:
      'Testing edge cases, refining micro-interactions, deploying to production, and bringing the experience into the real world.',
  },
  {
    index: '08',
    title: 'EVOLVE',
    summary:
      'Every product can improve. Continuously exploring, learning, experimenting, and discovering sharper ways to elevate the craft.',
  },
];

export const LAB_EXPERIMENTS: LabExperiment[] = [
  {
    id: 'fluid-dynamics',
    title: 'Fluid Dynamics',
    tag: 'DOMAIN WARPED INK',
    mode: 0,
    description: 'Real-time multi-octave domain-warped liquid currents sculpted by pointer velocity.',
  },
  {
    id: 'topography',
    title: 'Kinetic Topography',
    tag: 'CONTOUR GRAVITY',
    mode: 1,
    description: 'Carved elevation contour bands bending organically around cursor mass.',
  },
  {
    id: 'chromatic-prism',
    title: 'Chromatic Prism',
    tag: 'SPECTRAL REFRACTION',
    mode: 2,
    description: 'Phase-shifted RGB wave interference dispersing light across every click.',
  },
  {
    id: 'quantum-fabric',
    title: 'Quantum Fabric',
    tag: 'SPACETIME GRID',
    mode: 3,
    description: 'Architectural coordinate lattice warping smoothly around gravitational energy.',
  },
];

export const LAB_TOPICS = [
  'AI Experiments',
  '3D Web Experiences',
  'Interactive Interfaces',
  'Motion & Animation',
  'Visual Storytelling',
  'Creative Coding',
  'Prompt Engineering',
  'AI Video Experiments',
];

export const BEYOND_TECH: BeyondItem[] = [
  {
    id: 'football',
    index: '01',
    title: 'Football',
    subtitle: 'Energy & Teamwork',
    description:
      "Football has always been more than a game for me. It's passion, energy, competition and the excitement of being part of something bigger.",
    accent: '#D95D24',
  },
  {
    id: 'trekking',
    index: '02',
    title: 'Trekking',
    subtitle: 'Altitude & Perspective',
    description:
      'Exploring mountains, discovering new places and experiencing the quiet scale of the world beyond screens.',
    accent: '#2E9E6B',
  },
  {
    id: 'swimming',
    index: '03',
    title: 'Swimming',
    subtitle: 'Rhythm & Reset',
    description:
      'A way to stay active, reset mental noise, and find physical rhythm and balance.',
    accent: '#3B7AD9',
  },
  {
    id: 'curiosity',
    index: '04',
    title: 'Curiosity',
    subtitle: 'First-Principles Play',
    description:
      'Experimenting with new ideas, tools, technologies and creative possibilities—where the best breakthroughs begin.',
    accent: '#E5A03D',
  },
];

export const SOCIAL_LINKS: SocialLink[] = [
  {
    index: '01',
    label: 'Instagram',
    handle: '@nayan__027_',
    tagline: 'Visual reels, 3D experiments, behind-the-scenes & creative life',
    marqueeText: 'INSTAGRAM · @NAYAN__027_ · MOTION & VISUAL STORIES · AI EXPERIMENTS ·',
    accent: '#E1306C',
    href: 'https://www.instagram.com/nayan__027_',
    type: 'instagram',
  },
  {
    index: '02',
    label: 'X / Twitter',
    handle: '@nayan_narke',
    tagline: 'Daily builds, tech thoughts, AI workflows & product notes',
    marqueeText: 'X (TWITTER) · @NAYAN_NARKE · BUILD IN PUBLIC · TECH & AI NOTES ·',
    accent: '#D95D24',
    href: 'https://x.com/nayan_narke',
    type: 'twitter',
  },
  {
    index: '03',
    label: 'LinkedIn',
    handle: 'Nayan Narke',
    tagline: 'Product leadership, engineering updates & collaborations',
    marqueeText: 'LINKEDIN · NAYAN NARKE · CREATIVE TECHNOLOGIST · LEADERSHIP ·',
    accent: '#0A66C2',
    href: 'https://www.linkedin.com/in/nayan-narke-809a93222',
    type: 'linkedin',
  },
  {
    index: '04',
    label: 'Direct Email',
    handle: 'narke.nayan027@gmail.com',
    tagline: 'Inquiries, consulting, freelance builds & creative partnerships',
    marqueeText: 'EMAIL · NARKE.NAYAN027@GMAIL.COM · DIRECT TRANSMISSION ·',
    accent: '#E5A03D',
    href: 'mailto:narke.nayan027@gmail.com',
    type: 'email',
  },
];
