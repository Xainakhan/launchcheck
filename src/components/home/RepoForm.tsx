"use client";
import { ArrowRightIcon, GithubLogoIcon } from "@phosphor-icons/react/dist/ssr";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { AppParam, AppPath, HomePart, withRepo } from "@/lib/paths";
import { parseRepoName } from "@/lib/repo-name";
import styles from "./RepoForm.module.css";

const HINT_ID = "repo-hint";
const NOT_A_REPO = "That is not a link to a GitHub repo. It should look like https://github.com/your-name/your-app";
const NOT_OPEN = "Checks are not switched on yet. Please come back soon.";

/** The first step: asks which app to check, then goes on to GitHub to sign in. */
export function RepoForm({ wanted, canSignIn }: { wanted?: string; canSignIn: boolean }) {
  const [problem, setProblem] = useState<string | null>(null);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const repo = parseRepoName(new FormData(event.currentTarget).get(AppParam.Repo)?.toString());
    if (!repo) return setProblem(NOT_A_REPO);
    if (!canSignIn) return setProblem(NOT_OPEN);
    window.location.assign(withRepo(AppPath.Login, repo));
  }

  return (
    <form id={HomePart.Start} className={styles.form} action={AppPath.Home} onSubmit={submit} noValidate>
      <label className={styles.label} htmlFor={AppParam.Repo}>
        Paste the GitHub link of your app
      </label>
      <div className={styles.row} data-problem={problem !== null}>
        <GithubLogoIcon className={styles.logo} size={24} />
        <input
          className={styles.input}
          id={AppParam.Repo}
          name={AppParam.Repo}
          type="url"
          defaultValue={wanted}
          placeholder="https://github.com/your-name/your-app"
          autoComplete="off"
          spellCheck={false}
          aria-invalid={problem !== null}
          aria-describedby={HINT_ID}
          onChange={() => setProblem(null)}
        />
        <Button type="submit">
          Check my app
          <ArrowRightIcon size={20} data-arrow />
        </Button>
      </div>
      <p id={HINT_ID} className={problem ? styles.problem : styles.hint} aria-live="polite">
        {problem ?? "Next, you sign in with GitHub, so we know the app is yours."}
      </p>
    </form>
  );
}
