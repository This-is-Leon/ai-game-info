import * as Select from "@radix-ui/react-select";
import { Check, ChevronDown } from "lucide-react";

type Props = {
  label: string;
  value: string;
  options: [string, string][];
  onChange: (value: string) => void;
};

// Radix reserves the empty string for its placeholder. The first item clears the filter.
export default function FilterSelect({
  label,
  value,
  options,
  onChange,
}: Props) {
  const current = options.find(([key]) => key === value) ?? options[0];
  return (
    <Select.Root
      value={current[0] || "__all"}
      onValueChange={(key) => onChange(key === "__all" ? "" : key)}
    >
      <Select.Trigger
        className="filter-select"
        aria-label={label}
        data-filtered={!!current[0]}
      >
        <Select.Value>{current[1]}</Select.Value>
        <Select.Icon asChild>
          <ChevronDown size={16} aria-hidden />
        </Select.Icon>
      </Select.Trigger>
      <Select.Portal>
        <Select.Content
          className="filter-menu"
          position="popper"
          align="start"
          sideOffset={6}
          collisionPadding={10}
        >
          <Select.Viewport>
            {options.map(([key, name]) => (
              <Select.Item
                key={key}
                value={key || "__all"}
                className="filter-option"
              >
                <Select.ItemText>{name}</Select.ItemText>
                <Select.ItemIndicator>
                  <Check size={15} strokeWidth={2.4} />
                </Select.ItemIndicator>
              </Select.Item>
            ))}
          </Select.Viewport>
        </Select.Content>
      </Select.Portal>
    </Select.Root>
  );
}
