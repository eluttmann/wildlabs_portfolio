import { CaseStudyPage, caseStudyMetadata } from "@/components/case-study/CaseStudyPage";

export const metadata = caseStudyMetadata("world-lens");

export default function Page() {
  return <CaseStudyPage path="world-lens" />;
}
