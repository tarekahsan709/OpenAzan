import { RecordingPlayer as RecordingPlayer_2328e13e52f72d4ce50e2fbfaef264bc } from '@/admin/collections/recording-player.tsx';
import { TOTPField as TOTPField_4eaf6cb33cfb75be01716613e3c9a512 } from 'payload-totp/rsc';
import { InviteForm as InviteForm_e363173a1f5457a213b5a44f6adcf374 } from '@/admin/invitations/invite-form.tsx';
import { TimingPreview as TimingPreview_4051ba169dcef92019ec7ae5ed0a243b } from '@/admin/globals/timing-preview.tsx';
import { BrandIcon as BrandIcon_44ade43390e6fec2f1c71e768f70015c } from '@/admin/branding/brand.tsx';
import { BrandLogo as BrandLogo_44ade43390e6fec2f1c71e768f70015c } from '@/admin/branding/brand.tsx';
import { ListenersNavLink as ListenersNavLink_2f458be566b65724791b402316da4452 } from '@/admin/listeners/nav-link.tsx';
import { ServiceHealth as ServiceHealth_88514d667c6c4e2c4b78fb2a60ea0776 } from '@/admin/dashboard/service-health.tsx';
import { S3ClientUploadHandler as S3ClientUploadHandler_f97aa6c64367fa259c5bc0567239ef24 } from '@payloadcms/storage-s3/client';
import { TOTPProvider as TOTPProvider_4eaf6cb33cfb75be01716613e3c9a512 } from 'payload-totp/rsc';
import { TOTPSetup as TOTPSetup_4eaf6cb33cfb75be01716613e3c9a512 } from 'payload-totp/rsc';
import { TOTPVerify as TOTPVerify_4eaf6cb33cfb75be01716613e3c9a512 } from 'payload-totp/rsc';
import { ListenersView as ListenersView_45ac8d1ee68f5bfde41e82f08866071a } from '@/admin/listeners/listeners-view.tsx';
import { CollectionCards as CollectionCards_f9c02e79a4aed9a3924487c0cd4cafb1 } from '@payloadcms/next/rsc';

/** @type import('payload').ImportMap */
export const importMap = {
  '@/admin/collections/recording-player.tsx#RecordingPlayer':
    RecordingPlayer_2328e13e52f72d4ce50e2fbfaef264bc,
  'payload-totp/rsc#TOTPField': TOTPField_4eaf6cb33cfb75be01716613e3c9a512,
  '@/admin/invitations/invite-form.tsx#InviteForm':
    InviteForm_e363173a1f5457a213b5a44f6adcf374,
  '@/admin/globals/timing-preview.tsx#TimingPreview':
    TimingPreview_4051ba169dcef92019ec7ae5ed0a243b,
  '@/admin/branding/brand.tsx#BrandIcon': BrandIcon_44ade43390e6fec2f1c71e768f70015c,
  '@/admin/branding/brand.tsx#BrandLogo': BrandLogo_44ade43390e6fec2f1c71e768f70015c,
  '@/admin/listeners/nav-link.tsx#ListenersNavLink':
    ListenersNavLink_2f458be566b65724791b402316da4452,
  '@/admin/dashboard/service-health.tsx#ServiceHealth':
    ServiceHealth_88514d667c6c4e2c4b78fb2a60ea0776,
  '@payloadcms/storage-s3/client#S3ClientUploadHandler':
    S3ClientUploadHandler_f97aa6c64367fa259c5bc0567239ef24,
  'payload-totp/rsc#TOTPProvider': TOTPProvider_4eaf6cb33cfb75be01716613e3c9a512,
  'payload-totp/rsc#TOTPSetup': TOTPSetup_4eaf6cb33cfb75be01716613e3c9a512,
  'payload-totp/rsc#TOTPVerify': TOTPVerify_4eaf6cb33cfb75be01716613e3c9a512,
  '@/admin/listeners/listeners-view.tsx#ListenersView':
    ListenersView_45ac8d1ee68f5bfde41e82f08866071a,
  '@payloadcms/next/rsc#CollectionCards':
    CollectionCards_f9c02e79a4aed9a3924487c0cd4cafb1,
};
