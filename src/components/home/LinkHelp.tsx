import styles from "./LinkHelp.module.css";

const QUESTIONS = [
  {
    question: "Where do I find the link?",
    steps: ["Open github.com and sign in.", "Click your app's name in the list of repos. A repo is the folder on GitHub that holds your app's code.", "Copy the address at the top of your browser and paste it here."],
  },
  {
    question: "My app is not on GitHub yet",
    steps: ["Open your app in the tool you built it with, such as Lovable or Bolt.", "Look for GitHub in its menu or settings, and connect your account. This puts a copy of your code on GitHub.", "Open the new repo on GitHub and copy its address."],
  },
];

/** Answers for people who have never used GitHub. */
export function LinkHelp() {
  return (
    <div className={styles.help}>
      {QUESTIONS.map(({ question, steps }) => (
        <details key={question}>
          <summary className={styles.question}>{question}</summary>
          <ol className={styles.steps}>
            {steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </details>
      ))}
    </div>
  );
}
