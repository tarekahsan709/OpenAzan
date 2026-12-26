import {
  Accounts,
  AdvancePlay,
  CheckHealth,
  GetOverview,
  LinkAlexa,
  OpenSkill,
  PlanAzans,
  RecordStart,
  RunDueAzans,
  StartTest,
  TidyUp,
  UnlinkAlexa,
  type Ports,
} from '@openazan/core';

export function createUseCases(ports: Ports) {
  const planAzans = new PlanAzans(ports);
  const unlinkAlexa = new UnlinkAlexa(ports);
  const advancePlay = new AdvancePlay(ports, unlinkAlexa);
  return {
    planAzans,
    accounts: new Accounts(ports, planAzans, unlinkAlexa),
    checkHealth: new CheckHealth(ports),
    getOverview: new GetOverview(ports),
    linkAlexa: new LinkAlexa(ports, planAzans),
    openSkill: new OpenSkill(ports),
    recordStart: new RecordStart(ports),
    runDueAzans: new RunDueAzans(ports, advancePlay),
    startTest: new StartTest(ports, advancePlay),
    tidyUp: new TidyUp(ports),
  };
}
