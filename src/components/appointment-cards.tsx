import { Check, Zap } from "lucide-react";

/** Shared choice cards of the appointment form on the homepage and in the klantportaal. */
export const OptionCard = ({ selected, onClick, icon, label, description }: {
  selected: boolean; onClick: () => void; icon: React.ReactNode; label: string; description?: string;
}) => (
  <button
    type="button"
    onClick={onClick}
    className={`w-full text-left p-4 rounded-lg border-2 transition-all ${
      selected
        ? "border-primary bg-primary/5 shadow-md"
        : "border-border hover:border-primary/40 hover:bg-muted/50"
    }`}
  >
    <div className="flex items-center gap-3">
      <div className={`p-2 rounded-lg ${selected ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}>
        {icon}
      </div>
      <div>
        <p className="font-heading font-semibold text-foreground text-sm">{label}</p>
        {description && <p className="text-xs text-muted-foreground mt-0.5">{description}</p>}
      </div>
      {selected && <Check className="w-5 h-5 text-primary ml-auto" />}
    </div>
  </button>
);

export const PriorityCard = ({ selected, onClick, badge, label, description }: {
  selected: boolean; onClick: () => void; badge: string; label: string; description: string;
}) => (
  <button
    type="button"
    onClick={onClick}
    className={`relative w-full text-left p-4 pt-5 rounded-lg border-2 transition-all ${
      selected
        ? "border-primary bg-primary/10 shadow-[0_0_18px_hsl(var(--primary)/0.35)]"
        : "border-primary/50 bg-primary/5 hover:border-primary hover:shadow-[0_0_14px_hsl(var(--primary)/0.25)]"
    }`}
  >
    <span className="absolute -top-2.5 left-4 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-primary text-primary-foreground text-[10px] font-heading font-bold uppercase tracking-wider">
      <Zap className="w-3 h-3" /> {badge}
    </span>
    <div className="flex items-center gap-3">
      <div className={`p-2 rounded-lg ${selected ? "bg-primary text-primary-foreground" : "bg-primary/15 text-primary"}`}>
        <Zap className="w-4 h-4" />
      </div>
      <div>
        <p className="font-heading font-semibold text-foreground text-sm">{label}</p>
        <p className="text-xs text-muted-foreground mt-0.5">{description}</p>
      </div>
      {selected && <Check className="w-5 h-5 text-primary ml-auto" />}
    </div>
  </button>
);

