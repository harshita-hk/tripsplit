import { Lightbulb } from 'lucide-react'
import { IdeaSection } from './IdeaSection'

export function TipCallout({ tip }: { tip: string }) {
  return (
    <IdeaSection Icon={Lightbulb} title="Travel tip">
      <p className="rounded-r-lg border-l-4 border-accent bg-muted p-3 text-foreground">{tip}</p>
    </IdeaSection>
  )
}
