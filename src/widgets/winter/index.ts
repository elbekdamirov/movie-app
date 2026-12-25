import { lazy } from "react";

// Separate files, so nothing here is downloaded outside winter.
export const WinterDecor = lazy(() => import("./ui/WinterDecor"));
export const WinterForest = lazy(() => import("./ui/WinterForest"));
export const NewYearScene = lazy(() => import("./ui/NewYearScene"));
