import { useNavigate } from "react-router-dom";
import { CheckCircle2, ExternalLink, XCircle } from "lucide-react";
import { api, apiErrorMessage } from "@/services/api";
import { toast } from "@/hooks/use-toast";
import { ManageModel } from "@/components/model/ManageModel";

import GoodExample from "/olympic_standard_target.jpg";
import BadExample from "/bad_example.jpeg";

export const ModelCreate = () => {
  const navigate = useNavigate();

  const onClickSubmitTargetData = async (
    targetImageFile: File | null,
    modelName: string,
    innerDiameter: number,
    ringsAmount: number,
    bullseyePoint: { x: number; y: number },
    callbackFn: () => void,
  ) => {
    if (!targetImageFile || !modelName || !innerDiameter || !ringsAmount) {
      callbackFn();
      return;
    }

    try {
      const formData = new FormData();
      formData.append("image", targetImageFile);
      formData.append("modelName", modelName);
      formData.append("bullseyePointX", String(bullseyePoint.x));
      formData.append("bullseyePointY", String(bullseyePoint.y));
      formData.append("innerDiameter", String(innerDiameter));
      formData.append("ringsAmount", String(ringsAmount));

      await api.post("/models", formData);

      toast({
        title: "Target model added",
        description: "It's now available when you start a session.",
        variant: "success",
      });
      navigate("/trainingSession");
    } catch (error) {
      toast({
        title: "Couldn't add the target model",
        description: apiErrorMessage(error),
        variant: "destructive",
      });
    } finally {
      callbackFn();
    }
  };

  return (
    <ManageModel isCreatePage onSubmit={onClickSubmitTargetData}>
      <div className="surface grid gap-6 p-5 md:grid-cols-[1fr_auto] md:items-center md:p-6">
        <div>
          <h2 className="font-semibold">Choosing a good photo</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Shoot the target straight on so the rings are perfect circles, with no tilt or perspective. Skewed photos make
            scoring less accurate.
          </p>
          <a
            href="https://photokit.com/tools/warp/perspective/"
            target="_blank"
            rel="noreferrer"
            className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
          >
            Straighten a photo with a perspective tool <ExternalLink size={14} />
          </a>
        </div>
        <div className="flex justify-center gap-3">
          {[
            { src: GoodExample, label: "Good", ok: true },
            { src: BadExample, label: "Skewed", ok: false },
          ].map(({ src, label, ok }) => (
            <figure key={label} className="w-28 sm:w-32">
              <div className="aspect-square overflow-hidden rounded-xl ring-1 ring-border">
                <img src={src} alt={`${label} example`} className="h-full w-full object-cover" />
              </div>
              <figcaption className={`mt-2 flex items-center justify-center gap-1.5 text-xs font-medium ${ok ? "text-success" : "text-destructive"}`}>
                {ok ? <CheckCircle2 size={14} /> : <XCircle size={14} />} {label}
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
    </ManageModel>
  );
};
