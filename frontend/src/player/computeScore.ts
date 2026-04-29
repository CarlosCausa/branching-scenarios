// computeScore.ts

export type PathStep = {
  sceneId: string
  choiceId: string
}

export function computeTotalScore(
  scenario: any,
  path: PathStep[]
): number {
  let total = 0

  // Marca si ya hubo penalización en esa escena
  const hasPenalty = new Map<string, boolean>()

  // Marca si ya se dio un positivo en esa escena
  const positiveAwarded = new Map<string, boolean>()

  for (const step of path) {
    const scene = scenario.scenes?.[step.sceneId]
    if (!scene) continue

    const choice = (scene.choices || []).find(
      (c: any) => c.id === step.choiceId
    )
    if (!choice) continue

    const delta = Number(choice.scoreDelta || 0)

    // Negativos: SIEMPRE suman
    if (delta < 0) {
      total += delta
      hasPenalty.set(step.sceneId, true)
      continue
    }

    // Positivos:
    if (delta > 0) {
      // Si ya hubo error en ese nodo → NO sumar
      if (hasPenalty.get(step.sceneId)) continue

      // Si ya se otorgó positivo antes → NO duplicar
      if (positiveAwarded.get(step.sceneId)) continue

      total += delta
      positiveAwarded.set(step.sceneId, true)
    }
  }

  return total
}
