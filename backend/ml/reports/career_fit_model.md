# Career-fit model

Measures how well a student's study track fits a career or degree, so a DAE Electronics student is pointed to
electronics and electrical careers before unrelated ones.

- **Data:** O*NET 31.0 (U.S. Department of Labor/ETA, CC BY 4.0): importance of 33 knowledge areas in 910 occupations.
- **Model:** each occupation's knowledge profile, centred on the average occupation and unit length; careers and degrees are
  placed by matching their titles to 7,923 O*NET titles; DAE trades by the technician occupations they train for.
  Fit = cosine similarity.
- **Check 1:** O*NET's expert-rated related occupations vs random pairs (4,428 pairs): **AUC 0.942** (0.5 = chance).
- **Check 2:** each trade's own occupations, ranked among all 910:

| Trade | Worst rank of its own occupations | Top 5 occupations by fit |
|---|---|---|
| Electronics | 22 of 910 | Robotics Technicians; Electrical and Electronic Engineering Technologists and Technicians; Electrical Engineers; Robotics Engineers; Electronics Engineers, Except Computer |
| Electrical | 71 of 910 | Electrical and Electronics Repairers, Powerhouse, Substation, and Relay; Control and Valve Installers and Repairers, Except Mechanical Door; Helpers--Installation, Maintenance, and Repair Workers; Solar Energy Systems Engineers; Electrical and Electronic Engineering Technologists and Technicians |
| Mechanical | 78 of 910 | Mechanical Engineering Technologists and Technicians; Mechatronics Engineers; Mechanical Drafters; Aerospace Engineers; Robotics Technicians |
| Civil | 24 of 910 | Civil Engineers; Civil Engineering Technologists and Technicians; Transportation Engineers; Architectural and Civil Drafters; Surveyors |
| Computer / IT | 16 of 910 | Computer Network Support Specialists; Information Security Engineers; Computer Systems Engineers/Architects; Network and Computer Systems Administrators; Computer Programmers |
| Chemical | 6 of 910 | Chemical Equipment Operators and Tenders; Chemical Technicians; Chemical Plant and System Operators; Fuel Cell Engineers; Biomass Plant Technicians |
| Auto & Diesel | 6 of 910 | Motorboat Mechanics and Service Technicians; Automotive Engineering Technicians; Aircraft Mechanics and Service Technicians; Bus and Truck Mechanics and Diesel Engine Specialists; Automotive Engineers |
| Telecommunication | 5 of 910 | Telecommunications Equipment Installers and Repairers, Except Line Installers; Telecommunications Engineering Specialists; Radio, Cellular, and Tower Equipment Installers and Repairers; Telecommunications Line Installers and Repairers; Electrical and Electronic Engineering Technologists and Technicians |
| Architecture | 2 of 910 | Architectural and Civil Drafters; Architects, Except Landscape and Naval; Landscape Architects; Civil Engineers; Architectural and Engineering Managers |

Limits: O*NET describes US jobs; Pakistani DAE syllabi differ in detail. Used to rank careers for DAE students and to
suggest degrees; the student's interests (quiz) still count most.
