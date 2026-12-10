/** @layer shared / slice i18n / segment dictionaries */

const en = {
  logo: 'Vladimir_Leonov.dev',
  nav: {
    work: 'Work',
    stack: 'Stack',
    projects: 'Projects',
    engineering: 'Engineering',
    ask: 'AI assistant',
    contact: 'Contact',
    openMenu: 'Open menu',
    closeMenu: 'Close menu',
  },
  hero: {
    title: 'Senior Frontend & AI Engineer',
    titleLine2: 'Product-grade interfaces — and production AI systems',
    subheadline:
      '7+ years in programming with React & TypeScript. I architect frontend systems, lead teams, and ship complex UIs — real-time dashboards and CRM. Beyond the UI layer, I build AI RAG APIs on NestJS/Next.js with hybrid retrieval over vector databases and LLMs — semantic search and knowledge-base Q&A. Focused on performance, code quality, and predictable delivery.',
    badge: '7+ years · React · Next.js · TypeScript · NestJS · RAG · Team Lead',
    bullets: [
      'Architected FSD-based frontend → 40% faster UI module delivery',
      'Real-time dashboards (WebSocket) for mission-critical operations',
      'Knowledge Hub — NestJS RAG API (Qdrant + Gemini) for semantic search & doc Q&A',
      'Established code quality gates → 20% fewer bugs reaching QA',
    ],
    ctaCases: 'View case studies',
    ctaCv: 'Download CV',
    cvAlt: 'CV Russian version',
    microcopy:
      'Open to product & AI engineering roles in fintech & high-growth startups',
    seoKeywords:
      'Senior Frontend Developer, AI Engineer, React, Redux, TypeScript, NestJS, RAG, Qdrant, Gemini, vector database, JavaScript, HTML, CSS, Feature-Sliced Design, real-time UI, WebSocket, REST API, PostgreSQL, Git, GitHub, Figma, Scrum, component library, code review, mentoring, team lead, CI/CD, performance optimization, fintech-ready, product engineering',
  },
  expertise: {
    title: 'Technical Expertise',
    filterHint: 'Click to filter projects',
    cards: [
      {
        id: 'core',
        title: 'Core Stack',
        description: 'Expert level',
        items: [
          'React/NextJS & TypeScript',
          'Redux Toolkit',
          'JavaScript & HTML/CSS',
        ],
      },
      {
        id: 'architecture',
        title: 'Architecture',
        description: 'Enterprise patterns',
        items: ['Feature-Sliced Design', 'CI/CD & Git', 'Scrum & Figma'],
      },
      {
        id: 'ai',
        title: 'AI Integration',
        description: 'Applied ML in production',
        items: ['RAG pipelines', 'Qdrant vector DB', 'Nest.js APIs'],
      },
      {
        id: 'performance',
        title: 'Performance',
        description: 'Real-time solutions',
        items: ['WebSocket & REST', 'PostgreSQL', 'Vitest & code quality'],
      },
    ],
  },
  projects: {
    title: 'Projects',
    ndaLabel: 'Under NDA',
    openRepoLabel: 'Open repository',
    clearFilter: 'Show all projects',
    emptyFilter: 'No projects match this stack yet.',
    prevLabel: 'Previous projects',
    nextLabel: 'Next projects',
    cards: {
      'scada-nextgen': {
        title: 'Next-gen SCADA Platform',
        description:
          'Leading the React SPA rebuild of a legacy industrial SCADA (Webix MPA → modern stack) for operators and engineers. Architected FSD frontend, led a team of 3, shipped real-time WebSocket UI — 40% faster module delivery, 20% fewer bugs before QA.',
      },
      'crm-sales': {
        title: 'Corporate CRM',
        description:
          'Built a sales CRM from scratch to replace Excel workflows — architecture on React/Redux Toolkit, reusable UI kit, and performance work that hit FCP under 1.5s. Cut manager data-entry errors by 25% via validation and UX.',
      },
      'knowledge-hub-rag': {
        title: 'Knowledge Hub — AI RAG API',
        description:
          'Production-shaped NestJS backend for an AI knowledge product: RAG over articles with Qdrant (hybrid retrieval + rerank), Gemini LLM, auth/RBAC, and Dockerized Postgres. Foundation for commercial React/Next.js clients — copilots, semantic search, and doc Q&A on a modern full-stack AI stack.',
      },
      'rest-client-app': {
        title: 'REST Client — Next.js API Workbench',
        description:
          'Led a 2-person team building a Postman-style REST client on Next.js 15 — auth, request history, env variables, code snippets, and i18n, with server-side request forwarding for CORS. Production-shaped React/Next foundation for commercial developer tools and internal API consoles.',
      },
      'vladimir-dev': {
        title: 'Vladimir Dev — Portfolio & AI Assistant',
        description:
          'Built a bilingual, statically generated Next.js portfolio with FSD. The Ask widget connects through a Next.js BFF to a NestJS RAG API. It reranks results from Qdrant and PostgreSQL, uses Gemini to answer with sources, and caches responses. ESLint, Prettier, and GitHub Actions CI support code quality.',
      },
    },
  },
  work: {
    title: 'Work Experience',
    currentBadge: 'Current',
    materialsLabel: 'Course materials',
    prevLabel: 'Previous roles',
    nextLabel: 'Next roles',
    jobs: {
      mechatronica: {
        title: 'Senior Frontend Developer',
        company: 'NTC "Mechatronica"',
        period: 'Jan 2023 – Present',
        description:
          'Leading the React SPA rebuild of a next-gen industrial SCADA platform (legacy Webix MPA → modern stack) for engineers and operators. Apply modern frontend architectures (FSD, Atomic Design, Clean Architecture). Lead a team of 3 FE: requirements decomposition, mentoring, code review, hiring. Work in Agile (Scrum, sprints, Kanban). Real-time WebSocket UI and Code Quality practices (ESLint, Husky, Vitest) → 40% faster UI module delivery, 20% fewer bugs before QA.',
      },
      itfrog: {
        title: 'Frontend Developer',
        company: 'ITFrog LLC',
        period: 'May 2020 – Sep 2022',
        description:
          'Built a corporate sales CRM from scratch to replace scattered Excel workflows — React/Redux Toolkit architecture, reusable UI kit, and Figma-to-code delivery with Tailwind. Hit FCP under 1.5s via code splitting and lazy loading; cut manager data-entry errors by 25% through validation and UX (incl. batch deal editing).',
      },
      'ait-instructor': {
        title: 'Frontend Instructor',
        company: 'AIT TR GmbH',
        period: '2024 – 2025',
        description:
          'Taught frontend fundamentals through React for career-switchers at a DEKRA-accredited IT school in Germany (AIT TR). Designed and delivered a practical curriculum — HTML, CSS, JavaScript, TypeScript, React, Router, Formik/Yup, Redux Toolkit — with live sessions and lesson materials in a public GitHub repo. Strengthens mentoring and communication skills alongside product team leadership.',
      },
    },
  },
  philosophy: {
    title: 'Engineering Philosophy',
    description:
      'I build interfaces that stay reliable under real load — and teams that can keep shipping them. Code quality gates, clear architecture, and mentoring are how I turn complex product work into predictable delivery.',
    principles: [
      { id: 'quality', label: 'Code Quality' },
      { id: 'mentorship', label: 'Mentorship' },
      { id: 'architecture', label: 'Scalable Architecture' },
    ],
  },
  ask: {
    title: 'Ask about my experience',
    badge: 'Live demo',
    subtitle: 'Ask anything about my work, projects, or technical experience.',
    chatTitle: 'Portfolio assistant',
    onlineLabel: 'Ready to answer',
    historyLabel: 'Conversation history',
    emptyTitle: 'What would you like to know?',
    emptyDescription:
      'Choose a suggestion or write a question about my experience.',
    keyboardHint: 'Press Ctrl + Enter to send · Enter for a new line',
    openChatLabel: 'Open portfolio chat',
    placeholder: 'Ask about my stack, projects, or experience...',
    sendLabel: 'Send question',
    loading: 'Thinking',
    newChatLabel: 'New chat',
    deleteChatLabel: 'Delete chat',
    clearChatsLabel: 'Delete all chats',
    deleteError: 'Could not delete the chat. Please try again.',
    chatLimitHint: 'Delete a chat to start a new one.',
    historyLimitReached:
      'The conversation history limit ({messages} messages) has been reached. Start a new chat to continue.',
    emptyChatLabel: 'New conversation',
    chatListLabel: 'Saved chats',
    discuss: 'Want to discuss? → Contact',
    rateLimited: 'Too many requests.',
    retryIn: 'Try again in {seconds} sec.',
    error: 'Could not get an answer. Please try again.',
    tooLong: 'Your question must be no more than 500 characters.',
    suggestionsLabel: 'Suggested topics',
    answerLabel: 'AI answer based on portfolio sources',
    chips: [
      {
        id: 'frontend',
        label: 'My React and TypeScript projects',
        question: 'What have you built with React and TypeScript?',
      },
      {
        id: 'lead',
        label: 'How I led my frontend team',
        question:
          'How did you lead the SCADA frontend team at NTC Mechatronica?',
      },
      {
        id: 'impact',
        label: 'My results in SCADA and CRM',
        question: 'What results did you achieve in SCADA and CRM?',
      },
      {
        id: 'rag',
        label: 'What I built in Knowledge Hub',
        question: 'What did you build in the Knowledge Hub RAG project?',
      },
      {
        id: 'roles',
        label: 'What roles I’m considering',
        question: 'What roles are you considering?',
      },
    ],
    footerNote:
      'Answers from public portfolio content only. Not legal advice. Prefer email for hiring decisions.',
  },
  contactModal: {
    title: 'Get in Touch',
    email: 'Email',
    copy: 'Copy',
    copied: 'Copied!',
  },
  footer: {
    copyEmail: 'Copy email',
    copied: 'Copied!',
    social: {
      github: 'GitHub',
      linkedin: 'LinkedIn',
      telegram: 'Telegram',
    },
  },
  faq: {
    title: 'About & FAQ',
    summary:
      'Vladimir Leonov is a Senior Frontend & AI Engineer with 7+ years in programming. He builds product-grade React/TypeScript interfaces, leads frontend teams, and ships NestJS RAG APIs (Qdrant + Gemini) for semantic search and knowledge-base Q&A — focused on fintech and high-growth startups.',
    items: [
      {
        question: 'What does Vladimir Leonov do?',
        answer:
          'He works as a Senior Frontend & AI Engineer: architecting React/TypeScript UIs, leading small FE teams, and building production NestJS RAG backends with vector search and LLMs.',
      },
      {
        question: 'Which stack does he use?',
        answer:
          'Core stack: React, NextJS, TypeScript, Redux Toolkit. Architecture: Feature-Sliced Design, CI/CD. AI: NestJS, RAG pipelines, Qdrant, Gemini, Ollama, ChromaDB, Real-time: WebSocket, REST, PostgreSQL.',
      },
      {
        question: 'Is he open to new roles?',
        answer:
          'Yes — open to product and AI engineering roles in fintech and high-growth startups. Contact via email, LinkedIn, Telegram, or GitHub listed on this site.',
      },
      {
        question: 'Where is the portfolio available?',
        answer:
          'This site is available in English (/en) and Russian (/ru), with downloadable CV and public project links where not under NDA.',
      },
    ],
  },
  meta: {
    title: 'Vladimir Leonov — Senior Frontend & AI Engineer',
    description:
      'Senior Frontend & AI Engineer with 7+ years in programming: React, NextJS, TypeScript, NestJS, RAG, MCP, AI Agents pipelines, FSD architecture, real-time UI, team leadership. Building scalable product interfaces and production AI systems for fintech and high-growth startups.',
    ogTitle: 'Vladimir Leonov — Frontend & AI Engineer',
    ogDescription:
      'React, NextJS, TypeScript, NestJS, RAG. Product UI and production AI systems for fintech and high-growth startups.',
    keywords: [
      'Senior Frontend Developer',
      'AI Engineer',
      'React',
      'NextJS',
      'TypeScript',
      'NestJS',
      'RAG',
      'Feature-Sliced Design',
      'WebSocket',
      'fintech',
    ],
  },
} as const;

export default en;
