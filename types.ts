export interface Channel {
  id: string;
  name: string;
  logo: string;
  url: string;
  category: string;
  country?: string;
}

export interface CategoryGroup {
  name: string;
  channels: Channel[];
}

export enum PlayerState {
  IDLE,
  LOADING,
  PLAYING,
  ERROR
}