import type { FormEvent, RefObject } from 'react';
import { Button } from '@/ui/Button';

interface ImportFormProps {
  inputValue: string;
  setInputValue: (value: string) => void;
  loading: boolean;
  displayedError: string | null;
  inputRef: RefObject<HTMLInputElement | null>;
  onSubmit: (event: FormEvent) => void;
  inputInvalid: boolean;
  onCancelLoad: () => void;
}

function SetlistInput({
  inputValue,
  setInputValue,
  loading,
  displayedError,
  inputRef,
  inputInvalid,
}: Omit<ImportFormProps, 'onSubmit' | 'onCancelLoad'>) {
  return (
    <div className="import-input-wrap">
      <label htmlFor="setlist-input" className="input-label">
        setlist.fm URL or ID
      </label>
      <input
        ref={inputRef}
        id="setlist-input"
        type="text"
        className="input"
        value={inputValue}
        onChange={(event) => {
          setInputValue(event.target.value);
        }}
        placeholder="setlist.fm URL or 63de4613"
        disabled={loading}
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        inputMode="url"
        enterKeyHint="go"
        aria-invalid={inputInvalid}
        aria-describedby={displayedError ? 'setlist-error setlist-hint' : 'setlist-hint'}
      />
      <p id="setlist-hint" className="input-hint">
        Open the concert on{' '}
        <a href="https://www.setlist.fm/" target="_blank" rel="noopener">
          setlist.fm
        </a>{' '}
        and copy its address, or use an ID such as <code>63de4613</code>.
      </p>
    </div>
  );
}

function ImportActions({
  loading,
  onCancelLoad,
}: Pick<ImportFormProps, 'loading' | 'onCancelLoad'>) {
  return (
    <div className="import-actions">
      <Button type="submit" loading={loading} loadingChildren="Fetching setlist…">
        Import setlist
      </Button>
      {loading ? (
        <Button type="button" variant="secondary" onClick={onCancelLoad}>
          Cancel
        </Button>
      ) : null}
    </div>
  );
}

export function ImportForm({ onSubmit, ...props }: ImportFormProps) {
  return (
    <form onSubmit={onSubmit} className="import-form" noValidate>
      <SetlistInput {...props} />
      <ImportActions loading={props.loading} onCancelLoad={props.onCancelLoad} />
    </form>
  );
}
