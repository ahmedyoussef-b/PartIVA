import { PcbRequestForm } from '@/components/forms/pcb-request-form';

export default function CreerPcbPage() {
  return (
    <div className="py-2">
      <PcbRequestForm mode="client" />
    </div>
  );
}
