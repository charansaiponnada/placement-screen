import { flow, manual, script, out, types } from "@uipath/maestro-builder-sdk";

// Sample data: replace with the real candidate list when available.
const CANDIDATES = [
  { id: 1, name: "Aarav Sharma", cgpa: 8.7, gradYear: 2026, skills: "Java, SQL, Spring", score: 82 },
  { id: 2, name: "Diya Patel", cgpa: 9.1, gradYear: 2026, skills: "Python, ML, SQL", score: 91 },
  { id: 3, name: "Rohan Mehta", cgpa: 6.8, gradYear: 2025, skills: "C++, DSA", score: 64 },
  { id: 4, name: "Ananya Iyer", cgpa: 7.9, gradYear: 2026, skills: "JavaScript, React, Node", score: 77 },
  { id: 5, name: "Kabir Singh", cgpa: 7.2, gradYear: 2027, skills: "Java, Android", score: 70 },
  { id: 6, name: "Meera Nair", cgpa: 8.3, gradYear: 2026, skills: "Python, SQL, Power BI", score: 85 },
  { id: 7, name: "Vihaan Gupta", cgpa: 5.9, gradYear: 2026, skills: "HTML, CSS", score: 52 },
  { id: 8, name: "Isha Reddy", cgpa: 8.9, gradYear: 2025, skills: "Java, SQL, AWS", score: 88 },
  { id: 9, name: "Arjun Das", cgpa: 7.6, gradYear: 2026, skills: "Python, Django, SQL", score: 74 },
  { id: 10, name: "Sara Khan", cgpa: 9.4, gradYear: 2026, skills: "C++, Python, DSA", score: 95 },
];

export default flow("49e97619-2277-4246-b3d6-dc3317dfe573")
  .schemaVersion("1.9")
  .name("PlacementScreening")
  .trigger(manual(), { version: "1.0" })
  .triggerId("drive")
  .input({
    company: types.string,
    minCGPA: types.number,
    gradYear: types.number,
    margin: types.number,
    requiredSkills: types.string,
    minScore: types.number,
  })

  .step("candidates", script({ code: `return ${JSON.stringify(CANDIDATES)};`, returns: "array" }))

  .loop("screen", out("candidates"), (body) => body
    .step("current", script({
      code: "return { id: $vars.screen.currentItem.id, name: $vars.screen.currentItem.name };",
      returns: "object",
    })))

  .return({})
  .build();
