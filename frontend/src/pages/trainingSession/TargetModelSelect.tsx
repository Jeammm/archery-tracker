import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Check, Crosshair, Info, Plus } from "lucide-react";
import { api, apiErrorMessage } from "@/services/api";
import { toast } from "@/hooks/use-toast";
import { TargetModel } from "@/types/constant";
import { cn } from "@/lib/utils";
import { useAuth } from "@/context/AuthContext";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/common/PageHeader";

export const TargetModelSelect = () => {
  const navigate = useNavigate();
  const { user } = useAuth();

  const [models, setModels] = useState<TargetModel[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isStarting, setIsStarting] = useState<boolean>(false);
  const [selectedModel, setSelectedModel] = useState<TargetModel | null>(null);

  const onClickModel = (model: TargetModel) => {
    if (selectedModel && selectedModel._id === model._id) {
      onClickStart(model);
    } else {
      setSelectedModel(model);
    }
  };

  const onClickStart = async (modelData: TargetModel) => {
    if (isStarting) return;
    setIsStarting(true);
    try {
      const response = await api.post(
        "/sessions",
        { model: modelData.model },
        {
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${user?.token || ""}`,
          },
        },
      );

      navigate(`/trainingSession/live/${response.data._id}`);
    } catch (error) {
      console.error(`error selecting target model: ${error}`);
      toast({ title: "Couldn't start the session", description: apiErrorMessage(error), variant: "destructive" });
      setIsStarting(false);
    }
  };

  const fetchModels = useCallback(async () => {
    try {
      const response = await api.get("/models");
      setModels(response.data);
    } catch (error) {
      console.error(`error fetching target model: ${error}`);
      toast({ title: "Couldn't load target models", description: apiErrorMessage(error), variant: "destructive" });
    }
    setIsLoading(false);
  }, []);

  useEffect(() => {
    fetchModels();
  }, [fetchModels]);

  return (
    <div className="flex flex-col gap-6 pb-28">
      <PageHeader
        eyebrow="New session"
        title="Choose your target"
        description="Pick the target face you're shooting at today. It's used to locate the bullseye and score each arrow."
        actions={
          <Button asChild variant="outline">
            <Link to="/models/create">
              <Plus size={16} /> New target model
            </Link>
          </Button>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 md:gap-6">
        {isLoading
          ? [...Array(3)].map((_, index) => (
              <div className="surface overflow-hidden" key={`skeleton-${index}`}>
                <Skeleton className="aspect-[4/3] w-full rounded-none bg-muted" />
                <div className="space-y-2 p-4">
                  <Skeleton className="h-5 w-40 bg-muted" />
                  <Skeleton className="h-4 w-28 bg-muted" />
                </div>
              </div>
            ))
          : models.map((model) => {
              const isSelected = model._id === selectedModel?._id;
              return (
                <div
                  role="button"
                  tabIndex={0}
                  aria-pressed={isSelected}
                  className={cn(
                    "surface group relative cursor-pointer overflow-hidden text-left outline-none transition-all hover:-translate-y-0.5 hover:border-primary/40 focus-visible:ring-2 focus-visible:ring-ring",
                    isSelected && "border-primary shadow-glow hover:border-primary",
                  )}
                  onClick={() => onClickModel(model)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      onClickModel(model);
                    }
                  }}
                  key={model.model}
                >
                  <div className="relative aspect-[4/3] overflow-hidden bg-muted">
                    <img src={model.model_path} alt={model.model_name} className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]" />
                    <span
                      className={cn(
                        "absolute right-3 top-3 flex h-7 w-7 items-center justify-center rounded-full border-2 border-white/80 bg-black/30 text-primary-foreground backdrop-blur transition-all",
                        isSelected && "border-primary bg-primary",
                      )}
                    >
                      {isSelected && <Check size={16} strokeWidth={3} />}
                    </span>
                  </div>
                  <div className="flex items-start justify-between gap-3 p-4">
                    <div className="min-w-0">
                      <p className="truncate font-semibold">{model.model_name}</p>
                      <p className="mt-0.5 text-sm text-muted-foreground">
                        {model.rings_amount} rings · bullseye {model.bullseye_point[0]}, {model.bullseye_point[1]}
                      </p>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="-mr-2 -mt-1 shrink-0 text-muted-foreground"
                      aria-label={`About ${model.model_name}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        navigate(`/models/${model.model}`);
                      }}
                    >
                      <Info size={18} />
                    </Button>
                  </div>
                </div>
              );
            })}

        {!isLoading && (
          <Link
            to="/models/create"
            className="flex min-h-[200px] flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-border p-6 text-center text-muted-foreground transition-colors hover:border-primary/50 hover:text-foreground"
          >
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-muted">
              <Plus size={20} />
            </span>
            <span>
              <span className="block font-medium text-foreground">Add a target model</span>
              <span className="text-sm">Upload a photo of your own target face</span>
            </span>
          </Link>
        )}
      </div>

      {/* Sticky start bar */}
      <div
        className={cn(
          "fixed inset-x-0 bottom-0 z-30 px-4 pb-4 transition-all duration-300 lg:left-64 md:px-8",
          selectedModel ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-full opacity-0",
        )}
      >
        <div className="surface mx-auto flex max-w-3xl items-center gap-3 bg-card/90 p-2 pl-4 shadow-2xl">
          {selectedModel && (
            <img src={selectedModel.model_path} alt="" className="hidden h-10 w-10 rounded-lg object-cover sm:block" />
          )}
          <div className="min-w-0 flex-1">
            <p className="eyebrow">Selected target</p>
            <p className="truncate font-medium">{selectedModel?.model_name || ""}</p>
          </div>
          <Button size="lg" className="shrink-0 px-5" disabled={isStarting} onClick={() => selectedModel && onClickStart(selectedModel)}>
            <Crosshair size={18} /> {isStarting ? "Starting…" : "Start session"}
          </Button>
        </div>
      </div>
    </div>
  );
};
