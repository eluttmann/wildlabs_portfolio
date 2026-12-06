import { CaseStudyPage, caseStudyMetadata } from "@/components/case-study/CaseStudyPage";

export const metadata = caseStudyMetadata("autoresearcher");

export default function Page() {
  return <CaseStudyPage path="autoresearcher" />;
}
