import type { Slide } from "./types";

/**
 * Contenu d'exemple pour la démonstration de l'accueil.
 * Entièrement local : aucune donnée utilisateur, aucun appel à l'API de génération.
 * `keyPoints` doit contenir des extraits exacts de `excerpt` (ils sont surlignés).
 */
export interface DemoTopic {
  id: string;
  label: string;
  title: string;
  excerpt: string;
  keyPoints: string[];
  slides: Slide[];
}

export const DEMO_TOPICS: DemoTopic[] = [
  {
    id: "growth",
    label: "Quarterly review",
    title: "Q3 Growth Review",
    excerpt:
      "Revenue reached 4.2 million dollars in the third quarter, up 18 percent from the previous quarter. Enterprise customers drove most of the gain, while churn fell to 2.1 percent. The team plans to expand into two new markets next year, but hiring for sales engineers remains the main risk.",
    keyPoints: [
      "Revenue reached 4.2 million dollars",
      "churn fell to 2.1 percent",
      "hiring for sales engineers remains the main risk",
    ],
    slides: [
      { id: "g1", type: "title", title: "Q3 Growth Review", subtitle: "Sample deck built from the sample text", kicker: "Quarterly review" },
      { id: "g2", type: "bullets", title: "Where we stand", bullets: ["Revenue up 18% quarter over quarter", "Enterprise customers drove most of the gain", "Churn down to 2.1%"] },
      { id: "g3", type: "chart", title: "Illustrative revenue trend (M$)", chart: { labels: ["Q1", "Q2", "Q3"], values: [3.1, 3.6, 4.2] }, bullets: ["Q3 reached 4.2 million dollars"] },
      { id: "g4", type: "stats", title: "Key numbers", stats: [{ v: "4.2M", l: "Revenue, Q3" }, { v: "+18%", l: "Growth quarter over quarter" }, { v: "2.1%", l: "Churn" }] },
      { id: "g5", type: "closing", title: "Next steps", subtitle: "Enter two new markets · close the sales engineer hiring gap" },
    ],
  },
  {
    id: "roadmap",
    label: "Product roadmap",
    title: "Product Roadmap 2027",
    excerpt:
      "The mobile app will launch in the first quarter, followed by offline editing in the second. Our priority is reducing onboarding time from twelve minutes to under five. Each release will be reviewed with a pilot group of twenty customers before general availability.",
    keyPoints: [
      "The mobile app will launch in the first quarter",
      "reducing onboarding time from twelve minutes to under five",
      "pilot group of twenty customers",
    ],
    slides: [
      { id: "r1", type: "title", title: "Product Roadmap 2027", subtitle: "Sample deck · product planning", kicker: "Roadmap" },
      { id: "r2", type: "bullets", title: "Priorities 2027", bullets: ["Mobile app launch in Q1", "Offline editing in Q2", "Onboarding under five minutes"] },
      { id: "r3", type: "stats", title: "Targets", stats: [{ v: "12 → 5", l: "Minutes to onboard" }, { v: "20", l: "Pilot customers per release" }] },
      { id: "r4", type: "bullets", title: "Release process", bullets: ["Pilot each release with 20 customers", "Review feedback before rollout", "Publish general availability"] },
      { id: "r5", type: "closing", title: "Questions and discussion", subtitle: "Roadmap owners · next review in Q1" },
    ],
  },
  {
    id: "research",
    label: "Research summary",
    title: "Note-taking Habits",
    excerpt:
      "The study surveyed 480 students about note-taking habits. Most respondents preferred digital tools, yet 62 percent said handwritten summaries helped them remember more. The authors recommend combining both approaches in introductory courses.",
    keyPoints: [
      "The study surveyed 480 students",
      "62 percent said handwritten summaries helped them remember more",
      "combining both approaches in introductory courses",
    ],
    slides: [
      { id: "n1", type: "title", title: "Note-taking Habits", subtitle: "Sample deck · research summary", kicker: "Research" },
      { id: "n2", type: "stats", title: "Study at a glance", stats: [{ v: "480", l: "Students surveyed" }, { v: "62%", l: "Say handwritten summaries help recall" }] },
      { id: "n3", type: "bullets", title: "Findings", bullets: ["Most respondents preferred digital tools", "Handwritten summaries helped many remember more", "Both approaches have a role"] },
      { id: "n4", type: "bullets", title: "Recommendation", bullets: ["Digital tools for capturing notes", "Handwritten summaries for review", "Pilot the mix in introductory courses"] },
      { id: "n5", type: "closing", title: "Thank you", subtitle: "Questions welcome" },
    ],
  },
];
