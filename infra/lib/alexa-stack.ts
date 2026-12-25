import { CfnOutput, Stack } from 'aws-cdk-lib';
import { ServicePrincipal } from 'aws-cdk-lib/aws-iam';
import type { Construct } from 'constructs';
import { AWS_REGIONS } from '@openazan/adapters/amazon';
import type { AlexaRegion } from '@openazan/core';
import { AzanFunction } from './azan-function.ts';

export interface AlexaStackProps {
  readonly alexaRegion: AlexaRegion;
  readonly skillId: string;
}

/** The two functions Alexa calls. Alexa needs them in each region that has listeners. */
export class AlexaStack extends Stack {
  constructor(scope: Construct, id: string, { alexaRegion, skillId }: AlexaStackProps) {
    super(scope, id, {
      env: { region: AWS_REGIONS[alexaRegion] },
      description: `OpenAzan: answers Alexa in the ${alexaRegion} region`,
    });

    const smartHome = new AzanFunction(this, 'SmartHome', {
      entrypoint: 'smart-home',
      description: 'Links listeners and describes the virtual sensor to Alexa',
    });
    const skill = new AzanFunction(this, 'Skill', {
      entrypoint: 'skill',
      description: 'Plays the azan when the routine opens the skill',
    });

    // Only this skill may call them.
    smartHome.addPermission('Alexa', {
      principal: new ServicePrincipal('alexa-connectedhome.amazon.com'),
      eventSourceToken: skillId,
    });
    skill.addPermission('Alexa', {
      principal: new ServicePrincipal('alexa-appkit.amazon.com'),
      eventSourceToken: skillId,
    });

    // `pnpm skill:render` reads these to point the skill at the functions.
    new CfnOutput(this, 'SkillFunctionArn', { value: skill.functionArn });
    new CfnOutput(this, 'SmartHomeFunctionArn', { value: smartHome.functionArn });
  }
}
