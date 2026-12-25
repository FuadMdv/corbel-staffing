import type { CertificateId, RoleId } from "./types";

type Role = {
  name: string;
  /** "2 cleaners": the people, when the name alone does not count well. */
  people: [one: string, many: string];
  certificates: CertificateId[];
  /** Payroll taxes and workers' compensation, in hundredths of a percent of pay. Riskier work costs more to insure. */
  burden: number;
};

export const ROLES: Record<RoleId, Role> = {
  picker: { name: "Picker", people: ["picker", "pickers"], certificates: [], burden: 1350 },
  packer: { name: "Packer", people: ["packer", "packers"], certificates: [], burden: 1350 },
  loader: { name: "Loader", people: ["loader", "loaders"], certificates: [], burden: 1450 },
  forklift: { name: "Forklift driver", people: ["forklift driver", "forklift drivers"], certificates: ["forklift"], burden: 1400 },
  line: { name: "Line worker", people: ["line worker", "line workers"], certificates: ["food"], burden: 1300 },
  sanitation: { name: "Sanitation", people: ["cleaner", "cleaners"], certificates: ["food", "chemical"], burden: 1600 },
};

export const CERTIFICATES: Record<CertificateId, string> = {
  forklift: "Forklift card",
  food: "Food handler card",
  chemical: "Chemical safety card",
};
