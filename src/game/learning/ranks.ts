export interface RankReport {
  arena:{
    season:string;
    division:string|null;
    rating:number|null;
    played:number;
    history:{at:string;round:number;delta:number;rating:number}[];
  };
  mastery:{
    earned:number;
    total:number;
    due:string[];
    labs:{name:string;subject:string;solves:number;variants:number;days:number;earned:boolean}[];
    history:{day:string;name:string}[];
  };
}
