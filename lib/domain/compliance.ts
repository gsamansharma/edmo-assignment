import type {
  AdCopyContent,
  LandingPageContent,
  RegistrationFormContent,
} from "@/lib/ai/interface";

export type ComplianceRuleCode =
  | "CHAR_LIMIT_EXCEEDED"
  | "PROHIBITED_GUARANTEE"
  | "MISSING_EMAIL_CONSENT";

export interface ComplianceViolation {
  rule: ComplianceRuleCode;
  field: string;
  message: string;
  offendingText?: string;
  limit?: number;
  actual?: number;
}

export interface ComplianceResult {
  passed: boolean;
  violations: ComplianceViolation[];
}

export type AssetComplianceInput =
  | { assetType: "AD_COPY"; content: AdCopyContent }
  | { assetType: "LANDING_PAGE"; content: LandingPageContent }
  | { assetType: "REGISTRATION_FORM"; content: RegistrationFormContent };

export const AD_CHAR_LIMITS = {
  GOOGLE_SEARCH: { headline: 30, description: 90 },
  LINKEDIN_ADS: { headline: 70, introText: 150 },
  META_ADS: { headline: 40, primaryText: 125 },
  RETARGETING: { headline: 40, primaryText: 125 },
  EMAIL_NURTURE: { subject: 60 },
} as const;

/**
 * US Dept. of Education / FTC misrepresentation rule:
 * Prohibits misleading guarantees of admission, acceptance, job placement, or salary.
 */
const PROHIBITED_GUARANTEE_PATTERNS: RegExp[] = [
  /\bguaranteed?\s+admission\b/i,
  /\bguaranteed?\s+acceptance\b/i,
  /\b100%\s+acceptance\b/i,
  /\bautomatic\s+acceptance\b/i,
  /\bwill\s+get\s+you\s+admitted\b/i,
  /\bassured\s+admission\b/i,
  /\bguaranteed?\s+job\b/i,
  /\bjob\s+placement\s+guaranteed\b/i,
  /\b100%\s+job\s+placement(?:\s+guaranteed)?\b/i,
  /\bassured\s+placement\b/i,
  /\bguaranteed?\s+employment\b/i,
  /\bpromised\s+salary\b/i,
];

function checkProhibitedGuarantees(
  field: string,
  text: string
): ComplianceViolation[] {
  const violations: ComplianceViolation[] = [];
  for (const pattern of PROHIBITED_GUARANTEE_PATTERNS) {
    const match = text.match(pattern);
    if (match) {
      violations.push({
        rule: "PROHIBITED_GUARANTEE",
        field,
        offendingText: match[0],
        message: `Prohibited admission/outcome guarantee "${match[0]}" violates US Dept. of Education / FTC misrepresentation rules.`,
      });
    }
  }
  return violations;
}

function checkCharLimit(
  field: string,
  value: string,
  limit: number,
  channelLabel: string
): ComplianceViolation | null {
  if (value.length > limit) {
    return {
      rule: "CHAR_LIMIT_EXCEEDED",
      field,
      limit,
      actual: value.length,
      message: `${channelLabel} ${field} exceeds ${limit} characters (${value.length}/${limit}).`,
    };
  }
  return null;
}

function checkAdCopyCompliance(content: AdCopyContent): ComplianceViolation[] {
  const violations: ComplianceViolation[] = [];

  switch (content.channelType) {
    case "GOOGLE_SEARCH": {
      const h = checkCharLimit(
        "headline",
        content.headline,
        AD_CHAR_LIMITS.GOOGLE_SEARCH.headline,
        "Google Search"
      );
      if (h) violations.push(h);

      const d = checkCharLimit(
        "description",
        content.description,
        AD_CHAR_LIMITS.GOOGLE_SEARCH.description,
        "Google Search"
      );
      if (d) violations.push(d);

      violations.push(
        ...checkProhibitedGuarantees("headline", content.headline),
        ...checkProhibitedGuarantees("description", content.description),
        ...checkProhibitedGuarantees("cta", content.cta)
      );
      break;
    }

    case "LINKEDIN_ADS": {
      const h = checkCharLimit(
        "headline",
        content.headline,
        AD_CHAR_LIMITS.LINKEDIN_ADS.headline,
        "LinkedIn Ads"
      );
      if (h) violations.push(h);

      const i = checkCharLimit(
        "introText",
        content.introText,
        AD_CHAR_LIMITS.LINKEDIN_ADS.introText,
        "LinkedIn Ads"
      );
      if (i) violations.push(i);

      violations.push(
        ...checkProhibitedGuarantees("headline", content.headline),
        ...checkProhibitedGuarantees("introText", content.introText),
        ...checkProhibitedGuarantees("cta", content.cta)
      );
      break;
    }

    case "META_ADS":
    case "RETARGETING": {
      const label =
        content.channelType === "META_ADS" ? "Meta Ads" : "Retargeting";
      const limits = AD_CHAR_LIMITS[content.channelType];

      const h = checkCharLimit(
        "headline",
        content.headline,
        limits.headline,
        label
      );
      if (h) violations.push(h);

      const p = checkCharLimit(
        "primaryText",
        content.primaryText,
        limits.primaryText,
        label
      );
      if (p) violations.push(p);

      violations.push(
        ...checkProhibitedGuarantees("headline", content.headline),
        ...checkProhibitedGuarantees("primaryText", content.primaryText),
        ...checkProhibitedGuarantees("cta", content.cta)
      );
      break;
    }

    case "EMAIL_NURTURE": {
      const s = checkCharLimit(
        "subject",
        content.subject,
        AD_CHAR_LIMITS.EMAIL_NURTURE.subject,
        "Email Nurture"
      );
      if (s) violations.push(s);

      violations.push(
        ...checkProhibitedGuarantees("subject", content.subject),
        ...checkProhibitedGuarantees("previewText", content.previewText),
        ...checkProhibitedGuarantees("body", content.body),
        ...checkProhibitedGuarantees("cta", content.cta)
      );
      break;
    }

    case "ORGANIC_SOCIAL": {
      violations.push(
        ...checkProhibitedGuarantees("postText", content.postText),
        ...checkProhibitedGuarantees("cta", content.cta)
      );
      break;
    }
  }

  return violations;
}

function checkLandingPageCompliance(
  content: LandingPageContent
): ComplianceViolation[] {
  const violations: ComplianceViolation[] = [
    ...checkProhibitedGuarantees("heroHeadline", content.heroHeadline),
    ...checkProhibitedGuarantees("heroSubheadline", content.heroSubheadline),
    ...checkProhibitedGuarantees("eventSummary", content.eventSummary),
    ...checkProhibitedGuarantees("ctaLabel", content.ctaLabel),
  ];

  content.agendaBullets.forEach((bullet, index) => {
    violations.push(
      ...checkProhibitedGuarantees(`agendaBullets[${index}]`, bullet)
    );
  });

  return violations;
}

function checkRegistrationFormCompliance(
  content: RegistrationFormContent
): ComplianceViolation[] {
  const violations: ComplianceViolation[] = [
    ...checkProhibitedGuarantees("formTitle", content.formTitle),
    ...checkProhibitedGuarantees("submitLabel", content.submitLabel),
  ];

  const hasValidConsent = content.fields.some(
    (field) =>
      field.enabled &&
      (field.type === "consent" || field.isEmailConsent === true) &&
      typeof field.consentText === "string" &&
      field.consentText.trim().length > 0
  );

  if (!hasValidConsent) {
    violations.push({
      rule: "MISSING_EMAIL_CONSENT",
      field: "fields",
      message:
        "Registration form must include an enabled email consent field with non-empty consent copy (CAN-SPAM / TCPA compliance).",
    });
  }

  return violations;
}

export function checkAssetCompliance(
  input: AssetComplianceInput
): ComplianceResult {
  let violations: ComplianceViolation[] = [];

  switch (input.assetType) {
    case "AD_COPY":
      violations = checkAdCopyCompliance(input.content);
      break;
    case "LANDING_PAGE":
      violations = checkLandingPageCompliance(input.content);
      break;
    case "REGISTRATION_FORM":
      violations = checkRegistrationFormCompliance(input.content);
      break;
  }

  return {
    passed: violations.length === 0,
    violations,
  };
}
