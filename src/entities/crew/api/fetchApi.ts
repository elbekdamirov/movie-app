import { api } from "@/shared/api";
import type { IPagedResponse } from "@/entities/movie";
import type { ICombinedCredits, IPerson, IPersonSummary } from "../model/types";

export const fetchCrewById = async (id: string, signal: AbortSignal) => {
  const { data } = await api.get<IPerson>(`/person/${id}`, { signal });
  return data;
};

export const fetchPopularPeople = async (signal: AbortSignal) => {
  const { data } = await api.get<IPagedResponse<IPersonSummary>>("/person/popular", { signal });
  return data.results;
};

export const fetchCrewCreditsById = async (id: string, signal: AbortSignal) => {
  const { data } = await api.get<ICombinedCredits>(`/person/${id}/combined_credits`, { signal });
  return data;
};
