'use client';

import {
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from 'react';

type Tab = Readonly<{
  id: string;
  label: string;
  content: ReactNode;
}>;

export function Tabs({
  label,
  tabs,
}: Readonly<{ label: string; tabs: readonly Tab[] }>) {
  const [selected, setSelected] = useState(tabs[0]?.id ?? '');
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const keyMoves: Record<string, number> = {
      ArrowRight: 1,
      ArrowLeft: -1,
    };
    const move = keyMoves[event.key];
    let nextIndex: number | undefined;

    if (move) nextIndex = (index + move + tabs.length) % tabs.length;
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = tabs.length - 1;
    if (nextIndex === undefined) return;

    event.preventDefault();
    const nextTab = tabs[nextIndex];
    if (!nextTab) return;
    setSelected(nextTab.id);
    tabRefs.current[nextIndex]?.focus();
  }

  return (
    <div className="tabs">
      <div className="tab-list" role="tablist" aria-label={label}>
        {tabs.map((tab, index) => (
          <button
            aria-controls={`${tab.id}-panel`}
            aria-selected={selected === tab.id}
            id={`${tab.id}-tab`}
            key={tab.id}
            onClick={() => setSelected(tab.id)}
            onKeyDown={(event) => onKeyDown(event, index)}
            ref={(node) => {
              tabRefs.current[index] = node;
            }}
            role="tab"
            tabIndex={selected === tab.id ? 0 : -1}
            type="button"
          >
            {tab.label}
          </button>
        ))}
      </div>
      {tabs.map((tab) => (
        <div
          aria-labelledby={`${tab.id}-tab`}
          hidden={selected !== tab.id}
          id={`${tab.id}-panel`}
          key={tab.id}
          role="tabpanel"
          tabIndex={0}
        >
          {tab.content}
        </div>
      ))}
    </div>
  );
}

export function DialogDemo() {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  return (
    <>
      <button
        className="button button--secondary"
        onClick={() => dialogRef.current?.showModal()}
        type="button"
      >
        Open confirmation dialog
      </button>
      <dialog aria-labelledby={titleId} className="dialog" ref={dialogRef}>
        <form method="dialog">
          <header>
            <h2 id={titleId}>Record the implementation decision?</h2>
            <p>
              Dialogs reserve focus for a consequential choice and always name
              what will happen next.
            </p>
          </header>
          <div className="dialog__actions">
            <button className="button button--secondary" value="cancel">
              Cancel
            </button>
            <button className="button button--primary" value="confirm">
              Record decision
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}

export function DrawerDemo() {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  return (
    <>
      <button
        className="button button--secondary"
        onClick={() => dialogRef.current?.showModal()}
        type="button"
      >
        Open detail drawer
      </button>
      <dialog aria-labelledby={titleId} className="drawer" ref={dialogRef}>
        <form method="dialog">
          <div className="drawer__topline">
            <span>Record detail</span>
            <button
              aria-label="Close detail drawer"
              className="icon-button"
              value="close"
            >
              ×
            </button>
          </div>
          <h2 id={titleId}>Evidence stays beside the decision.</h2>
          <p>
            Drawers preserve page context while exposing supporting records,
            history, and linked evidence.
          </p>
          <dl className="detail-list">
            <div>
              <dt>Source</dt>
              <dd>Confirmed requirement</dd>
            </div>
            <div>
              <dt>Policy</dt>
              <dd>Version 1</dd>
            </div>
          </dl>
        </form>
      </dialog>
    </>
  );
}
