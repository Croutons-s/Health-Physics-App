// Toolboxes: documents grouped by the work they are used for. A document stays in its own category in Documents as well.
// docs: [document id, what it is for, [[page, text of the link]]]. cfr: [part, section, what it covers]. Page links must match the bundled PDFs: tools/test_toolbox.mjs checks them.
export const HOTLINE = { tel: '800-695-7403', mail: 'allegation@nrc.gov' };
export const BOXES = [
  { id: 'ENF', name: 'Enforcement Toolbox', sub: 'Policy, manual, screening, citations and orders', groups: [
    ['Policy and manual', [
      ['enforcement-policy', '', [[15, '2.3 Disposition of Violations'], [49, '6.3 Materials Operations'], [61, '6.7 Health Physics'], [65, '6.8 Transportation'], [67, '6.9 Inaccurate Information or Failure to Make a Required Report'], [71, '6.10 Discrimination'], [75, '6.12 Materials Security'], [93, '8.0 Table of Base Civil Penalties']]],
      ['enforcement-manual', 'How NRC staff process violations', [[102, '2.1 Minor Violations'], [104, '2.2 Noncited Violations'], [258, '1.1 Wrongdoing'], [411, '3.1 Loss, Abandonment, or Improper Transfer'], [415, '3.2 Transportation'], [418, '3.3 Medical']]],
      ['enforcement-manual-appendix-c', 'Wording for notices of violation, by regulation'],
      ['enforcement-manual-appendix-e', 'What the NRC treats as minor']]],
    ['Guidance memoranda and issue summaries', [
      ['egm-13-003', ''],
      ['ris-2018-01', ''],
      ['ris-2011-10', '']]],
    ['Screening and documenting', [
      ['imc-0610-app-b', 'Screening questions for minor or more than minor', [[4, '0610B-05 Screening questions']]],
      ['imc-0610', 'How noncompliances are written up', [[16, '0610-07 Documenting Noncompliances'], [24, '0610-13 Enforcement Discretion'], [27, '15.01 Minor Violations']]],
      ['imc-2800', 'Follow-up after escalated enforcement', [[28, '07.03 Follow-up Inspection to Escalated Enforcement']]]]]],
    cfr: [['2', '2.201', 'Notice of violation'], ['2', '2.202', 'Orders'], ['2', '2.204', 'Demand for information'], ['2', '2.205', 'Civil penalties'], ['2', '2.206', 'Requests for action'], ['30', '30.9', 'Completeness and accuracy of information'], ['30', '30.10', 'Deliberate misconduct'], ['30', '30.61', 'Modification and revocation of licenses'], ['30', '30.63', 'Violations'], ['30', '30.64', 'Criminal penalties']] },
  { id: 'ALG', name: 'Allegation Toolbox', sub: 'Safety Hotline, procedures and worker protection', groups: [
    ['NRC procedures', [
      ['md-8.8', 'NRC policy and handbook'],
      ['allegation-manual', 'Detailed steps from intake to closure', [[26, '3.1 Allegation Receipt'], [112, '4.1 Alleger Identity Protection'], [128, '5.1 Allegation Review Board'], [201, '5.7 Evaluation of Wrongdoing Concerns'], [217, '5.9 Allegation Closure']]],
      ['ip-40002', 'Inspecting an allegation'],
      ['ip-93100', 'Following up on a chilled work environment']]],
    ['For workers and licensees', [
      ['form-3', 'The notice that licensees must post'],
      ['nureg-br-0240', 'How to report a concern, and what happens next'],
      ['nureg-br-0313', 'Early mediation of discrimination complaints'],
      ['ris-2005-18', 'Guidance for licensees'],
      ['ris-2012-01', 'What the NRC expects of a safety culture'],
      ['ris-2005-16', 'Complaints about NRC staff']]],
    ['Also covers allegations', [
      ['imc-2800', 'Materials inspection program', [[26, 'Reactive Inspections for Allegations']]],
      ['imc-0610', 'Inspection reports', [[32, '16.07 Allegations']]],
      ['ip-87129', 'Master materials licensees', [[43, 'Appendix G Response to Safety Concerns or Allegations'], [54, 'Attachment 5 Allegation Review Checklist']]],
      ['enforcement-policy', 'Discrimination violations', [[71, '6.10 Discrimination']]],
      ['enforcement-manual', 'Discrimination cases', [[292, '1.3 Discrimination']]]]]],
    cfr: [['19', '19.11', 'Posting of notices to workers'], ['19', '19.15', 'Consultation with workers during inspections'], ['19', '19.16', 'Requests by workers for inspections'], ['19', '19.20', 'Employee protection'], ['30', '30.7', 'Employee protection'], ['30', '30.10', 'Deliberate misconduct']] },
];
export const boxDocs = id => new Set((BOXES.find(b => b.id === id)?.groups || []).flatMap(g => g[1].map(d => d[0])));
