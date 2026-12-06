import { CaseStudyPage, caseStudyMetadata } from "@/components/case-study/CaseStudyPage";

export const metadata = caseStudyMetadata("langchain");

export default function Page() {
  return <CaseStudyPage path="langchain" />;
}
