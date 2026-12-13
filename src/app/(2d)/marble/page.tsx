import { CaseStudyPage, caseStudyMetadata } from "@/components/case-study/CaseStudyPage";

export const metadata = caseStudyMetadata("marble");

export default function Page() {
  return <CaseStudyPage path="marble" />;
}
