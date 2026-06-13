import { useEffect, useRef, useState } from 'react';
import { Search } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

interface SearchInputProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
}

/** Debounced (300ms) search field with a leading icon — keeps typing snappy while list queries lag behind. */
export function SearchInput({ value, onChange, placeholder = 'Search…', className }: SearchInputProps) {
  const [internal, setInternal] = useState(value);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  // Stay in sync when the parent resets the value externally (e.g. clearing filters).
  useEffect(() => {
    setInternal(value);
  }, [value]);

  useEffect(() => {
    if (internal === value) return;
    const timer = window.setTimeout(() => onChangeRef.current(internal), 300);
    return () => window.clearTimeout(timer);
  }, [internal, value]);

  return (
    <div className={cn('relative', className)}>
      <Search
        className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
        aria-hidden="true"
      />
      <Input
        type="search"
        role="searchbox"
        value={internal}
        onChange={(event) => setInternal(event.target.value)}
        placeholder={placeholder}
        className="pl-9"
      />
    </div>
  );
}
