export const ADMIN_TEMPLATES = [
    {
        title: 'Contract routing',
        content: `# Contract routing
      
      - [ ] MSA on file or needed
      - [ ] SOW sent for signature
      - [ ] Client PO received
      - [ ] Filed in 07 Admin attachments
      `,
      },
    {
      title: 'SOW checklist',
      content: `# SOW checklist
  
  - [ ] Scope & deliverables defined
  - [ ] Timeline & milestones
  - [ ] Fees & payment schedule
  - [ ] IP & usage rights
  - [ ] Signatories identified
  `,
    },
    {
      title: 'Invoice tracker',
      content: `# Invoice tracker
  
  | Invoice # | Amount | Sent | Paid | Notes |
  |-----------|--------|------|------|-------|
  |           |        |      |      |       |
  `,
    },
  ] as const;