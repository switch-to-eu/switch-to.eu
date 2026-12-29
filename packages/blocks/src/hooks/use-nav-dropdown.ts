"use client";

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type FocusEvent,
  type PointerEvent,
} from "react";

interface PanelPosition {
  top: number;
  containerLeft: number;
  containerWidth: number;
  triggerLeft: number;
}

function getPanelPosition(trigger: HTMLElement): PanelPosition | null {
  const header = document.querySelector("header");
  const container = header?.querySelector(".container");
  if (!header || !container) return null;
  const containerRect = container.getBoundingClientRect();
  return {
    top: header.getBoundingClientRect().bottom,
    containerLeft: containerRect.left,
    containerWidth: containerRect.width,
    triggerLeft: trigger.getBoundingClientRect().left,
  };
}

/**
 * State for the panels that open from the header, one at a time. Render the
 * trigger and its panel next to each other in an element with `getGroupProps`:
 * the tab order then follows the DOM, and the panel closes when focus leaves.
 */
export function useNavDropdown() {
  const baseId = useId();
  const triggers = useRef(new Map<string, HTMLElement>());
  const closeTimer = useRef<ReturnType<typeof setTimeout>>(null);
  const openedByHover = useRef(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [position, setPosition] = useState<PanelPosition | null>(null);

  const cancelClose = useCallback(() => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
  }, []);

  const close = useCallback(() => {
    cancelClose();
    setOpenId(null);
  }, [cancelClose]);

  const open = (id: string) => {
    const trigger = triggers.current.get(id);
    if (!trigger) return;
    cancelClose();
    setPosition(getPanelPosition(trigger));
    setOpenId(id);
  };

  useEffect(() => cancelClose, [cancelClose]);

  useEffect(() => {
    if (!openId) return;
    const trigger = triggers.current.get(openId);

    const onResize = () => {
      if (trigger) setPosition(getPanelPosition(trigger));
    };
    const onEscape = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      // Focus in the panel would be lost when the panel goes away.
      if (trigger?.parentElement?.contains(document.activeElement)) {
        trigger.focus();
      }
      close();
    };
    window.addEventListener("resize", onResize);
    document.addEventListener("keydown", onEscape);
    return () => {
      window.removeEventListener("resize", onResize);
      document.removeEventListener("keydown", onEscape);
    };
  }, [openId, close]);

  const panelId = (id: string) => `${baseId}-${id.replace(/\s+/g, "-")}`;

  // A tap also sends a pointerenter. Without the check, the tap opens the panel
  // and the click that follows closes it again.
  const onPointerLeave = (e: PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    cancelClose();
    closeTimer.current = setTimeout(() => setOpenId(null), 150);
  };

  return {
    openId,
    position,
    close,
    getGroupProps: () => ({
      onBlur: (e: FocusEvent<HTMLElement>) => {
        // No relatedTarget: a click on plain text in the panel. Keep it open.
        if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) {
          close();
        }
      },
    }),
    /** Hover behaviour only, for a trigger that is a link. */
    getHoverProps: (id: string) => ({
      ref: (el: HTMLElement | null) => {
        if (el) triggers.current.set(id, el);
        else triggers.current.delete(id);
      },
      onPointerEnter: (e: PointerEvent) => {
        if (e.pointerType !== "mouse") return;
        if (openId !== id) openedByHover.current = true;
        open(id);
      },
      onPointerLeave,
    }),
    getTriggerProps: (id: string) => ({
      type: "button" as const,
      "aria-expanded": openId === id,
      "aria-controls": openId === id ? panelId(id) : undefined,
      onClick: () => {
        // The pointer already opened the panel, so this click means "open".
        const keepOpen = openId !== id || openedByHover.current;
        openedByHover.current = false;
        if (keepOpen) open(id);
        else close();
      },
    }),
    getPanelProps: (id: string) => ({
      id: panelId(id),
      onPointerEnter: cancelClose,
      onPointerLeave,
    }),
  };
}
