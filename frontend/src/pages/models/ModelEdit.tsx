import { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { api, apiErrorMessage } from "@/services/api";
import { ManageModel, ManageModelSkeleton } from "@/components/model/ManageModel";
import { toast } from "@/hooks/use-toast";
import { TargetModel } from "@/types/constant";

export const ModelEdit = () => {
  const navigate = useNavigate();
  const { modelName } = useParams();
  const [modelData, setModelData] = useState<TargetModel | null>(null);

  const fetchModelData = useCallback(async () => {
    try {
      const response = await api.get<TargetModel>(`/models/${modelName}`);
      setModelData(response.data);
    } catch (error) {
      console.error(`error fetching model data ${error}`);
      toast({ title: "Couldn't load the target model", description: apiErrorMessage(error), variant: "destructive" });
    }
  }, [modelName]);

  const onClickUpdateTargetModel = async (
    modelId: string,
    modelName: string,
    innerDiameter: number,
    ringsAmount: number,
    bullseyePoint: { x: number; y: number },
    callbackFn: () => void,
  ) => {
    if (!modelName || !innerDiameter || !ringsAmount) {
      callbackFn();
      return;
    }
    try {
      const formData = new FormData();
      formData.append("modelName", modelName);
      formData.append("bullseyePointX", String(bullseyePoint.x));
      formData.append("bullseyePointY", String(bullseyePoint.y));
      formData.append("innerDiameter", String(innerDiameter));
      formData.append("ringsAmount", String(ringsAmount));

      await api.patch(`/models/${modelId}`, formData);

      toast({
        title: "Target model updated",
        description: "Your changes have been saved.",
        variant: "success",
      });
      navigate("/trainingSession");
    } catch (error) {
      toast({
        title: "Couldn't update the target model",
        description: apiErrorMessage(error),
        variant: "destructive",
      });
    } finally {
      callbackFn();
    }
  };

  useEffect(() => {
    fetchModelData();
  }, [fetchModelData]);

  if (!modelData) {
    return <ManageModelSkeleton />;
  }

  return <ManageModel modelData={modelData} onUpdate={onClickUpdateTargetModel} />;
};
