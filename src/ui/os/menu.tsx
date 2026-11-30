"use client";

import { useRef, type ComponentProps } from "react";
import { Menu as DsMenu } from "@content-ventures/design-system/v3";

type Props = ComponentProps<typeof DsMenu>;
type Trigger = Parameters<Props["trigger"]>[0];

const ITEMS = '[role="menuitem"]:not([aria-disabled="true"]), [role="menuitemradio"]:not([aria-disabled="true"]), [role="menuitemcheckbox"]:not([aria-disabled="true"])';

/**
 * The design system's menu with one guarantee more: once it is open, the focus is inside it.
 * The system asks for the focus the instant the panel appears, and with "reduce motion" on the panel is still hidden at that
 * instant, so the browser refuses and nobody asks again: Escape then goes to the button and the menu stays open.
 * Here the focus is asked again, frame by frame, until it is taken: the panel when it was opened by the pointer
 * (no item marked until the first arrow), the first item (the last, with the arrow up) when it was opened by the keyboard.
 * Escape then closes it and gives the focus back to the button, as the system does.
 */
export function Menu({ trigger, onOpenChange, ...rest }: Props) {
  const button = useRef<HTMLButtonElement | null>(null);
  const how = useRef<"pointer" | "first" | "last">("pointer");

  const settle = () => {
    let frames = 0;
    const step = () => {
      const from = button.current;
      if (!from || from.getAttribute("aria-expanded") !== "true" || frames++ > 40) return;
      const panel = document.getElementById(from.getAttribute("aria-controls") ?? "");
      if (!panel) return void requestAnimationFrame(step);
      if (panel.contains(document.activeElement)) return;
      if (getComputedStyle(panel).visibility === "hidden") return void requestAnimationFrame(step);
      const items = Array.from(panel.querySelectorAll<HTMLElement>(ITEMS));
      const target = how.current === "pointer" ? panel : (how.current === "last" ? items[items.length - 1] : items[0]) ?? panel;
      target.focus({ preventScroll: true });
      if (!panel.contains(document.activeElement)) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };

  return (
    <DsMenu
      {...rest}
      onOpenChange={(open) => {
        onOpenChange?.(open);
        if (open) settle();
      }}
      trigger={(props: Trigger) =>
        trigger({
          ...props,
          onClick: (event) => {
            how.current = event && event.detail > 0 ? "pointer" : "first";
            props.onClick(event);
          },
          onKeyDown: (event) => {
            if (event.key === "ArrowDown") how.current = "first";
            if (event.key === "ArrowUp") how.current = "last";
            props.onKeyDown(event);
          },
          ref: (node) => {
            button.current = node;
            props.ref(node);
          },
        })
      }
    />
  );
}
