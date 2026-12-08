/**
 * HEC National Skill Competency Test (NSCT) — facts and syllabus.
 * Source: HEC, "NSCT 2027 – Framework, Design and Specification" (Tables 3.1, 3.2, Appendices A–K),
 * https://www.hec.gov.pk/english/HECAnnouncements/Documents/NSCT/NSCT%202027%20-%20%20Framework%2c%20Design%20and%20Specification.pdf
 * Course topics are copied from the framework's course outlines (shortened).
 */
export interface NsctCourse { name: string; topics: string }
export interface NsctProgramme { code: string; name: string; domain: NsctCourse[] }

export const NSCT_CORE: NsctCourse[] = [
  {
    "name": "Programming Fundamentals",
    "topics": "Introduction to problem solving, a brief review of Von-Neumann architecture, Introduction to programming, role of compiler and linker, introduction to algorithms, basic data types and variables, input/output constructs, arithmetic, comparison and logical operators, conditional statements and execution flow for conditional statements, repetitive statements and execution flow for repetitive statements, lists and their memory organization, multi-dimensional lists, introduction to modular programming, function definition and calling, stack rolling and unrolling, string and string operations, point"
  },
  {
    "name": "Object Oriented Programming",
    "topics": "Introduction to object oriented design, history and advantages of object oriented design, introduction to object oriented programming concepts, classes, objects, data encapsulation, constructors, destructors, access modifiers, const vs non-const functions, static data members & functions, function overloading, operator overloading, identification of classes and their relationships, composition, aggregation, inheritance, multiple inheritance, polymorphism, abstract classes and interfaces, generic programming concepts, function & class templates, standard template library, object streams, data a"
  },
  {
    "name": "Database Systems",
    "topics": "Basic database concepts, Database approach vs. file based system, database architecture, three level schema architecture, data independence, relational data model, attributes, schemas, tuples, domains, relation instances, keys of relations, integrity constraints, relational algebra, selection, projection, Cartesian product, types of joins, normalization, functional dependencies, normal forms, entity relationship model, entity sets, attributes, relationship, entity-relationship diagrams, Structured Query Language (SQL), Joins and sub-queries in SQL, Grouping and aggregation in SQL, concurrency"
  },
  {
    "name": "Data Structures",
    "topics": "Abstract data types, complexity analysis, Big Oh notation, Stacks (linked lists and array implementations), Recursion and analyzing recursive algorithms, divide and conquer algorithms, Sorting algorithms (selection, insertion, merge, quick, bubble, heap, shell, radix, bucket), queue, dequeuer, priority queues (linked and array implementations of queues), linked list & its various types, sorted linked list, searching an unsorted array, binary search for sorted arrays, hashing and indexing, open addressing and chaining, trees and tree traversals, binary search trees, heaps, M-way tress, balanced"
  },
  {
    "name": "Information Security",
    "topics": "Information security foundations, security design principles; security mechanisms, symmetric and asymmetric cryptography, encryption, hash functions, digital signatures, key management, authentication and access control; software security, vulnerabilities and protections, malware, database security; network security, firewalls, intrusion detection; security policies, policy formation and enforcement, risk assessment, cybercrime, law and ethics in information security, privacy and anonymity of data."
  },
  {
    "name": "Artificial Intelligence",
    "topics": "An Introduction to Artificial Intelligence and its applications towards Knowledge Based Systems; Introduction to Reasoning and Knowledge Representation, Problem Solving by Searching (Informed searching, Uninformed searching, Heuristics, Local searching, Min-max algorithm, Alpha beta pruning, Game-playing); Case Studies: General Problem Solver, Eliza, Student, Macsyma; Learning from examples; ANN and Natural Language Processing; Recent trends in AI and applications of AI algorithms. Python programming language will be used to explore and illustrate various issues and techniques in Artificial In"
  },
  {
    "name": "Computer Networks",
    "topics": "Introduction and protocols architecture, basic concepts of networking, network topologies, layered architecture, physical layer functionality, data link layer functionality, multiple access techniques, circuit switching and packet switching, LAN technologies, wireless networks, MAC addressing, networking devices, network layer protocols, IPv4 and IPv6, IP addressing, sub netting, CIDR, routing protocols, transport layer protocols, ports and sockets, connection establishment, flow and congestion control, application layer protocols, latest trends in computer networks."
  },
  {
    "name": "Software Engineering",
    "topics": "Nature of Software, Overview of Software Engineering, Professional software development, Software engineering practice, Software process structure, Software process models, Agile software Development, Agile process models, Agile development techniques, Requirements engineering process, Functional and non-functional requirements, Context models, Interaction models, Structural models, behavioral models, model driven engineering, Architectural design, Design and implementation, UML diagrams, Design patterns, Software testing and quality assurance, Software evolution, Project management and projec"
  },
  {
    "name": "Operating Systems",
    "topics": "Operating systems basics, system calls, process concept and scheduling, inter-process communication, multithreaded programming, multithreading models, threading issues, process scheduling algorithms, thread scheduling, multiple-processor scheduling, synchronization, critical section, synchronization hardware, synchronization problems, deadlocks, detecting and recovering from deadlocks, memory management, swapping, contiguous memory allocation, segmentation & paging, virtual memory management, demand paging, thrashing, memory-mapped files, file systems, file concept, directory and disk structur"
  },
  {
    "name": "Analysis of Algorithms",
    "topics": "Introduction; role of algorithms in computing, Analysis on nature of input and size of input Asymptotic notations; Big- -o, little- recurrence relations; Algorithm Design Techniques, Brute Force Approach, Divide-and-conquer approach; Merge, Quick Sort, Greedy approach; Dynamic programming; Elements of Dynamic Programming, Search trees; Heaps; Hashing; Graph algorithms, shortest paths, sparse graphs, String matching; Introduction to complexity classes."
  }
];

export const NSCT_PROGRAMMES: NsctProgramme[] = [
  {
    "code": "CS",
    "name": "BS Computer Science",
    "domain": [
      {
        "name": "Theory of Automata & Formal Languages",
        "topics": "Finite State Models: Language definitions preliminaries, Regular expressions/Regular languages, Finite automata Pumping lemma and non-regular language. Grammars and PDA: CFGs, Derivations, derivation trees and ambiguity, Simplifying CFLs, Normal form grammars and parsing, Decidability, Context sensitive languages, Turing machines, Post machine, Variations on TM, TM encoding, Universal Turing Machine, Defining Computers by TMs."
      },
      {
        "name": "Computer Architecture",
        "topics": "energy; instruction set architecture (RISC-V or MIPS), instruction formats and addressing modes, RISC vs CISC; computer arithmetic, integer and IEEE 754 floating-point units; single-cycle and multi-cycle datapath and control; pipelining, structural, data and control hazards, forwarding, stalls and branch prediction; memory hierarchy, cache organization (direct-mapped and set-associative), replacement and write policies, cache performance; virtual memory, page tables and TLBs; instruction-level parallelism, superscalar and out-of-order execution; data-level parallelism, vector, SIMD and GPU arc"
      },
      {
        "name": "Parallel and Distributed Computing",
        "topics": "Asynchronous/synchronous computation/communication, concurrency control, fault tolerance, GPU architecture and programming, heterogeneity, interconnection topologies, load balancing, memory consistency model, memory hierarchies, Message passing interface (MPI), MIMD/SIMD, multithreaded programming, parallel algorithms & architectures, parallel I/O, performance analysis and tuning, power, programming models (data parallel, task parallel, process-centric, shared/distributed memory), scalability and performance studies, scheduling, storage systems, synchronization, and tools (Cuda, Swift, Globus"
      }
    ]
  },
  {
    "code": "SE",
    "name": "BS Software Engineering",
    "domain": [
      {
        "name": "Software Construction & Development",
        "topics": "Software construction fundamentals, coding standards and defensive programming, code review, version control and branching strategies, build automation and continuous integration, debugging, unit testing and test-driven development, refactoring, API and framework use, configuration management, deployment basics, working in agile teams."
      },
      {
        "name": "Software Quality Engineering",
        "topics": "Software quality concepts and cost of quality, quality standards and models (ISO 9001, ISO/IEC 25010, CMMI), software quality assurance planning, reviews and inspections, verification and validation, testing levels and techniques (black box, white box), test automation, defect management, software metrics, process improvement."
      },
      {
        "name": "Software Requirement Engineering",
        "topics": "Requirements engineering process, stakeholders and elicitation techniques (interviews, workshops, observation, prototyping), functional and non-functional requirements, requirements analysis and negotiation, use cases and user stories, requirements modeling with UML, writing an SRS, requirements validation and verification, traceability and requirements change management, requirements in agile projects."
      }
    ]
  },
  {
    "code": "AI",
    "name": "BS Artificial Intelligence",
    "domain": [
      {
        "name": "Machine Learning",
        "topics": "Introduction to machine learning; concept learning: General-to-specific ordering of hypotheses, Version spaces Algorithm, Candidate elimination algorithm; Supervised Learning: decision trees, Naive Bayes, Artificial Neural Networks, Support Vector Machines, Overfitting, noisy data, and pruning, Measuring Classifier Accuracy; Linear and Logistic regression; Unsupervised Learning: Hierarchical Agglomerative Clustering, k-means partitional clustering; Self-Organizing Maps (SOM), k-Nearest-neighbor algorithm; Semi-supervised learning with EM using labeled and unlabeled data; Reinforcement Learning"
      },
      {
        "name": "Artificial Neural Networks & Deep Learning",
        "topics": "Introduction and history of neural networks, Basic architecture of neural networks, Perceptron and Adaline (Minimum Error Learning) for classification. Basics of deep learning, learning networks, Shallow vs. Deep learning etc.; Machine learning theory training and test sets, evaluation, etc. Selected topics from: Gradient descent (Delta) rule, Hebbian, Neo-Hebbian and Differential Hebbian Learning, Drive Reinforcement Theory, Kohonen Self Organizing Maps, Associative memory, Bi-directional associative memory (BAM), Energy surfaces, The Boltzmann machines, Backpropagation Networks, Feedforward"
      },
      {
        "name": "Natural Language Processing",
        "topics": "Introduction & History of NLP, Parsing algorithms, Basic Text Processing, Minimum Edit Distance, Language Modeling, Spelling Correction, Text Classification, Deterministic and stochastic grammars, CFGs, Representing meaning /Semantics, Semantic roles, Semantics and Vector models, Sentiment Analysis, Temporal representations, Corpus-based methods, N-grams and HMMs, Smoothing and backoff, POS tagging and morphology, Information retrieval, Vector space model, Precision and recall, Information extraction, Relation Extraction (dependency, constituency grammar), Language translation, Text classifica"
      }
    ]
  },
  {
    "code": "DS",
    "name": "BS Data Science",
    "domain": [
      {
        "name": "Data Mining",
        "topics": "Introduction to data mining and basic concepts, Pre-Processing Techniques & Summary Statistics, Association Rule mining using Apriori Algorithm and Frequent Pattern Trees, Introduction to Classification Types, Supervised Classification (Decision trees, Naïve Bayes Classification, K-Nearest Neighbors, Support Vector Machines etc.), Unsupervised Classification (K Means, K Median, Hierarchical and Divisive Clustering, Kohonen Self Organizing maps), outlier & anomaly detection, Web and Social Network Mining, Data Mining Trends and Research Frontiers. Implementing concepts using Python"
      },
      {
        "name": "Data Visualization",
        "topics": "Introduction of Exploratory Data Analysis and Visualization, Building Blocks and Basic Operations; Types of Exploratory Graphs, single and multi-dimensional summaries, five number summary, box plots, histogram, bar plot and others; Distributions, their representation using histograms, outliers, variance; Probability Mass Functions and their visualization; Cumulative distribution functions, percentile-based statistics, random numbers; Modelling distributions, exponential, normal, lognormal, pareto; Probability density functions, kernel density estimation; Relationship between variables, scatter"
      },
      {
        "name": "Big Data Analytics",
        "topics": "Introduction and Overview of Big Data Systems; Platforms for Big Data, Hadoop as a Platform, Hadoop Distributed File Systems (HDFS), MapReduce Framework, Resource Management in the cluster (YARN), Apache Scala Basic, Apache Scala Advances, Resilient Distributed Datasets (RDD), Apache Spark, Apache Spark SQL, Data analytics on Hadoop / Spark, Machine learning on Hadoop / Spark, Spark Streaming, Other Components of Hadoop Ecosystem"
      }
    ]
  },
  {
    "code": "CY",
    "name": "BS Cyber Security",
    "domain": [
      {
        "name": "Network Security",
        "topics": "Introduction to network security, Networking Concepts and Protocols, Network Threats and Vulnerabilities, Network Security Planning and Policy, Access Control, Defense against Network Attacks, DOS and DDOS detection and prevention, Firewalls, Intrusion Detection and Prevention Systems, Antivirus Filtering, Naming and DNS Security, DNSSEC, IP security, Secure Sockets Layer, VPN, Packet Sniffing and spoofing, Honeypot, Ethernet Security, Wireless Security, Wireless Attacks, Wireless LAN Security with 802.11i, Wireless Security Protocols, Wireless Intrusion Detection, Physical access and Security"
      },
      {
        "name": "Secure Software Design and Development",
        "topics": "Secure software concepts; System issues; System properties; Software Project Time Management; Software Project Costing; Software Quality Assurance; Security Concepts in the SDLC; Risk management; Security standards (e.g., coding standards, NIST standards, Federal Information Processing Standards); Best practices (e.g., OWASP development guide, OWASP code review guide, OWASP testing guide); Security methodologies (e.g., Socratic Methodology, Operationally Critical Threat, Asset, and Vulnerability Evaluation, STRIDE and DREAD, Open Source Security Testing Methodology Manual); Security frameworks"
      },
      {
        "name": "Digital Forensics",
        "topics": "An introduction to Digital Forensics; use of digital forensics; Key technical concepts; Challenges in Digital Forensics; The Difference between Computer Experts and Digital Forensics Experts; Investigative Process Methodologies; Education, Training, and Awareness; Laws, Standards, and Regulations; Ethics and Professional Conduct; Digital Evidence Management; Collecting evidence; Antiforensics; Network forensics; Mobile and Embedded Forensics; Cloud forensics; Internet Forensics; social media forensics; Investigation Methods for Collecting Digital Evidence; Digital Forensic Readiness; Digital f"
      }
    ]
  },
  {
    "code": "BI",
    "name": "BS Bioinformatics",
    "domain": [
      {
        "name": "Evolutionary Biology",
        "topics": "Origin of life and history of evolutionary thought, natural selection, genetic drift, gene flow and mutation, population genetics and Hardy-Weinberg equilibrium, speciation, molecular evolution and molecular clocks, phylogenetics and tree construction, comparative genomics and human evolution, computational tools for evolutionary analysis."
      },
      {
        "name": "Intro to Bioinformatics & Computational Biology",
        "topics": "Introduction to bioinformatics and biological databases (GenBank, UniProt, PDB), sequence formats, pairwise alignment (dynamic programming), BLAST and database searching, multiple sequence alignment, phylogenetic analysis, gene and motif finding, introduction to protein structure prediction, introduction to microarray and sequencing data analysis, scripting for biological data (e.g., Python/BioPython)."
      },
      {
        "name": "Fundamentals of Genetics",
        "topics": "Mendelian genetics and extensions, chromosomes and linkage, pedigree analysis, DNA structure and replication, gene expression and regulation, mutation and DNA repair, population and quantitative genetics, genetic technologies (PCR, cloning, sequencing), genomes and genetic variation, applications in medicine and agriculture."
      }
    ]
  },
  {
    "code": "ISY",
    "name": "BS Information Systems",
    "domain": [
      {
        "name": "System Analysis",
        "topics": "Information systems and the SDLC, development methodologies, project initiation and feasibility analysis, requirements elicitation, process modeling (DFDs), data modeling (ERDs), object-oriented analysis with UML, system proposal and documentation, introduction to design, implementation and maintenance considerations."
      },
      {
        "name": "Enterprise Resource Planning Systems",
        "topics": "Evolution of enterprise systems and ERP, ERP modules (finance, HR, supply chain, sales, manufacturing), business process reengineering, ERP architecture, ERP selection and implementation life cycle, customization and integration, change management and training, ERP and e-business, post- implementation issues, hands-on with an ERP system (e.g., SAP or Odoo)."
      },
      {
        "name": "Management of Information Systems",
        "topics": "Information systems in organizations, IS strategy and alignment with business goals, IT governance, decision support and management information systems, data and knowledge management, IT investment and value, outsourcing and sourcing decisions, IS security and risk management, ethical and legal issues, managing IS projects and change."
      }
    ]
  },
  {
    "code": "MG",
    "name": "BS Multimedia & Gaming",
    "domain": [
      {
        "name": "Mobile Multimedia",
        "topics": "Multimedia fundamentals: text, images, audio, video and animation, digital representation and file formats, compression standards (JPEG, MP3, MPEG/H.264), multimedia streaming and delivery over mobile networks, mobile device capabilities and constraints, mobile multimedia APIs, authoring tools, mobile application development with multimedia, quality of service."
      },
      {
        "name": "Game Design and Development",
        "topics": "History and genres of games, elements of game design (mechanics, dynamics, aesthetics), game design document, level design and storytelling, game development life cycle and team roles, introduction to a game engine (e.g., Unity), game loop, asset pipeline, prototyping, playtesting and iteration, game monetization and publishing."
      },
      {
        "name": "Video Production Techniques",
        "topics": "Pre-production, production and post-production workflow, scripting and storyboarding, camera operation and composition, lighting and sound recording, video editing and transitions, color correction, titles and basic visual effects, audio mixing, export formats and compression, distribution and basic production ethics."
      }
    ]
  },
  {
    "code": "IT",
    "name": "BS Information Technology",
    "domain": [
      {
        "name": "Web Technologies",
        "topics": "Internet and web architecture, HTTP, HTML5 and CSS3, responsive design, JavaScript and DOM, client-side frameworks, server-side programming (e.g., Node.js or PHP), RESTful services and APIs, database connectivity, sessions and authentication, web security basics, web hosting and deployment."
      },
      {
        "name": "Database Administration & Management",
        "topics": "DBA roles, DBMS architecture and installation, storage structures, user and privilege management, database security and auditing, backup and recovery strategies, monitoring and performance tuning, indexing and query optimization, high availability and replication, data migration, hands-on administration of a DBMS (e.g., Oracle, SQL Server or PostgreSQL)."
      },
      {
        "name": "System & Network Administration",
        "topics": "Role of a system administrator, installing and configuring Linux and Windows servers, user and group management, file systems and storage, process and service management, scripting for automation, network configuration and services (DNS, DHCP, web, mail), directory services, monitoring and logging, backup and recovery, basic system hardening."
      }
    ]
  },
  {
    "code": "CE",
    "name": "BS Computer Engineering",
    "domain": [
      {
        "name": "Digital Logic Design",
        "topics": "Number Systems, Logic Gates, Boolean Algebra, Combination logic circuits and designs, Simplification Methods (K-Map, Quinn Mc-Cluskey method), Flip Flops and Latches, Asynchronous and Synchronous circuits, Counters, Shift Registers, Counters, Triggered devices & its types. Mealy machines and Moore machines. Binary Arithmetic and Arithmetic Circuits, Memory Elements, State Machines. Introduction Programmable Logic Devices (CPLD, FPGA) Lab Assignments using tools such as Verilog HDL/VHDL, MultiSim."
      },
      {
        "name": "Computer Architecture",
        "topics": "energy; instruction set architecture (RISC-V or MIPS), instruction formats and addressing modes, RISC vs CISC; computer arithmetic, integer and IEEE 754 floating-point units; single-cycle and multi-cycle datapath and control; pipelining, structural, data and control hazards, forwarding, stalls and branch prediction; memory hierarchy, cache organization (direct-mapped and set-associative), replacement and write policies, cache performance; virtual memory, page tables and TLBs; instruction-level parallelism, superscalar and out-of-order execution; data-level parallelism, vector, SIMD and GPU arc"
      },
      {
        "name": "Signals & Systems",
        "topics": "Signal classification and basic operations, system properties (linearity, time invariance, causality, stability), LTI systems and convolution, Fourier series and Fourier transform, Laplace transform, sampling theorem, discrete-time signals and systems, Z-transform, frequency response, simulation with MATLAB or Python."
      }
    ]
  }
];
