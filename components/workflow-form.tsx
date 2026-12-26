'use client';

import {
  createContext,
  Fragment,
  startTransition,
  useActionState,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';

export type FormState = Readonly<{
  status: 'idle' | 'error' | 'success';
  message?: string;
}>;

const idle: FormState = { status: 'idle' };

const Announce = createContext<(message: string) => void>(() => {});

/** Speaks results from one place that stays put, since a form can vanish when it succeeds. */
export function RoomStatus({ children }: Readonly<{ children: ReactNode }>) {
  const [message, announce] = useState('');
  return (
    <Announce value={announce}>
      <p className="visually-hidden" role="status">
        {message}
      </p>
      {children}
    </Announce>
  );
}

export function WorkflowForm<State extends FormState>({
  send,
  submit,
  hidden = {},
  primary = false,
  children,
  after,
}: Readonly<{
  send: (previous: FormState, data: FormData) => Promise<State>;
  submit: string;
  hidden?: Readonly<Record<string, string | number>>;
  primary?: boolean;
  children?: ReactNode;
  /** Shown under the message once a change succeeds. */
  after?: (result: State) => ReactNode;
}>) {
  const announce = useContext(Announce);
  const [state, action, pending] = useActionState(
    async (previous: State | FormState, data: FormData) => {
      const result = await send(previous, data);
      announce(result.message ?? '');
      return result;
    },
    idle,
  );
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.status === 'success') form.current?.reset();
  }, [state]);

  return (
    <form
      action={action}
      className="scope-item-editor assurance-form"
      onSubmit={(event) => {
        // React clears a form after its action, even when the action refused.
        // Sending it by hand keeps what the person typed.
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        announce('');
        startTransition(() => action(data));
      }}
      ref={form}
    >
      {/* A new record version brings new values, so the fields start again with them. */}
      <Fragment key={JSON.stringify(hidden)}>
        {Object.entries(hidden).map(([name, value]) => (
          <input key={name} name={name} type="hidden" value={value} />
        ))}
        {children}
      </Fragment>
      {state.message ? (
        <p className={`workflow-message workflow-message--${state.status}`}>
          {state.message}
        </p>
      ) : null}
      {state.status === 'success' ? after?.(state as State) : null}
      <button
        className={`button button--${primary ? 'primary' : 'secondary'}`}
        disabled={pending}
        type="submit"
      >
        {pending ? 'Saving' : submit}
      </button>
    </form>
  );
}
