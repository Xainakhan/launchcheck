import type { ComponentProps } from "react";
import styles from "./Button.module.css";
import { cx } from "./cx";

export enum ButtonVariant {
  Primary = "primary",
  Quiet = "quiet",
  Inverse = "inverse",
}

interface Look {
  variant?: ButtonVariant;
}

const classFor = (variant: ButtonVariant, className?: string) => cx(styles.button, styles[variant], className);

export function Button({ variant = ButtonVariant.Primary, className, type = "button", ...rest }: ComponentProps<"button"> & Look) {
  return <button type={type} className={classFor(variant, className)} {...rest} />;
}

/** A plain link on purpose: sign-in addresses must not be fetched ahead of time. */
export function ButtonLink({ variant = ButtonVariant.Primary, className, ...rest }: ComponentProps<"a"> & Look) {
  return <a className={classFor(variant, className)} {...rest} />;
}
