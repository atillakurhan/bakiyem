import { Button } from "@/components/ui/button";
import { useFontSize } from "@/hooks/useFontSize";
import { Minus, Plus, Type } from "lucide-react";

export const FontSizeControl = () => {
  const { size, inc, dec, reset } = useFontSize();
  return (
    <div className="flex items-center gap-1 border rounded-lg px-1 py-1 bg-card">
      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={dec} title="Yazıyı küçült">
        <Minus className="w-3.5 h-3.5" />
      </Button>
      <button
        onClick={reset}
        className="text-xs font-medium px-1.5 min-w-[40px] hover:text-primary flex items-center gap-1"
        title="Varsayılana dön"
      >
        <Type className="w-3 h-3" />
        {size}
      </button>
      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={inc} title="Yazıyı büyüt">
        <Plus className="w-3.5 h-3.5" />
      </Button>
    </div>
  );
};
