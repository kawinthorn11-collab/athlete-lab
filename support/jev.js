import { topics } from "./answers.js";

export const model = "jev-1.16.0";
const about = "`message` is from a user of Athlete Lab, a workout web app with a rep-counting camera. It may be in Thai or English, with slang or typos.";
export const questions = {
  topic: {
    type: "choice",
    instructions: about + " Which topic is `message` about?",
    criteria: Object.fromEntries(Object.entries(topics).map(([id, x]) => [id, x.means])),
  },
  fits: {
    type: "noul",
    instructions: {
      context: about,
      question: "Is `message` about one of `topics`, clearly enough to answer with a standard help text for that topic?",
      topics: Object.values(topics).map((x) => x.means),
    },
    criteria: {
      true: "The message clearly asks about, or reports, something one of the topics covers, or is only a greeting or thanks",
      false: "The message is about something else, is too vague to tell, or asks for something none of the topics covers",
    },
  },
  danger: {
    type: "noul",
    instructions: about + " Does `message` describe a possible medical emergency happening to someone now or during this workout?",
    criteria: {
      true: "Chest pain or pressure, severe trouble breathing, fainting or nearly fainting, collapse, seizure, signs of a stroke, severe bleeding, a serious head or neck injury, or a wish to harm themselves",
      false: "An app problem, a general question, ordinary muscle soreness, mild joint pain, or normal tiredness after exercise",
    },
  },
  person: {
    type: "noul",
    instructions: about + " Does `message` need a staff member to decide or act?",
    criteria: {
      true: "Asks for a refund or reports a charge, asks staff to change or delete an account or data for them, makes a complaint or legal request, reports a security problem, proposes business, or asks to talk to a person",
      false: "A question or problem that a standard help text could answer, including how the user can delete their own data and whether the app is free",
    },
  },
};

const share = (n) => Number.isFinite(n) && n >= 0 && n <= 1;
export function read(reply) {
  const { topic, fits, danger, person } = reply?.answers || {};
  const sure = topic?.probabilities?.[topic.choice];
  if (!Object.hasOwn(topics, topic?.choice ?? "") || ![sure, fits?.noul, danger?.noul, person?.noul].every(share)) throw Error("Unexpected Jev answer");
  return { topic: topic.choice, sure, fits: fits.noul, danger: danger.noul, person: person.noul };
}
export async function ask(message, key, fetcher = fetch) {
  const r = await fetcher("https://api.typesafe.ai/v1/systemone", {
    method: "POST",
    signal: AbortSignal.timeout(8000),
    headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" },
    body: JSON.stringify({ model, state: { message }, questions }),
  });
  if (!r.ok) throw Error("Jev HTTP " + r.status);
  const reply = await r.json();
  return { ...read(reply), tokens: reply.usage?.input_tokens || 0 };
}
