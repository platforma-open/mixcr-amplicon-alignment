<script setup lang="ts">
import type {
  ListStepsParams,
  StepResourceOverride,
  StepRule,
} from "@platforma-open/milaboratories.mixcr-amplicon-alignment.model";
import { PlBtnSecondary, PlNumberField, PlTooltip } from "@platforma-sdk/ui-vue";
import { computed } from "vue";
import { useApp } from "../app";
import { KnownSteps } from "../stepResources";

// The steps come from the prerun's plan once the operator asks for it, or else from the steps a
// run has reported; the placeholders are the workflow's defaults. Only a value the user types is
// stored, so an untouched field follows the defaults.

const app = useApp();

// The planning command failed: the output carries an error and no value, so the section shows
// the message instead of waiting.
const planError = computed(() => app.model.outputErrors.stepDefaults?.message);
const steps = computed(() => app.model.outputs.stepDefaults?.steps ?? KnownSteps.value);

// Plans once per click: the prerun sees these values, not the live fields.
function listSteps() {
  const d = app.model.data;
  app.model.data.listStepsParams = {
    tagPattern: d.tagPattern,
    assemblingFeature: d.assemblingFeature,
    cloneClusteringMode: d.cloneClusteringMode,
  } satisfies ListStepsParams;
}

// The memory floor is the one field the editor sets. min matches the model's schema
// (StepResourceOverride): a value below it would make the block unable to run.
function memFloor(step: string): number | undefined {
  return app.model.data.stepResources?.[step]?.memFloor;
}

function setMemFloor(step: string, v: number | undefined) {
  const all = { ...app.model.data.stepResources };
  const one: StepResourceOverride = { ...all[step], memFloor: v };
  if (v === undefined) delete one.memFloor;
  if (Object.keys(one).length === 0) delete all[step];
  else all[step] = one;
  app.model.data.stepResources = Object.keys(all).length === 0 ? undefined : all;
}

// A step whose own override sets memIntercept, memSlope or cap runs on its row with those
// fields: the row's floor before any lowering, at most the cap, with no report sizing and no
// retries. The editor sets none of these, but the block's data may carry them.
// Otherwise a blank field takes the memory per sample process when one is set: the step gets
// exactly that, with no report sizing and no retries.
// Otherwise "default" when the step's rule is unknown: it came from a run's logs, not a plan.
// A step sized from the clone estimate shows that sizing's floor. Where the backend retries, the
// floor is the first attempt's, and the placeholder says the step retries.
function placeholder(req: {
  step: string;
  defaultRule?: StepRule;
  cloneFloor?: number;
  retries?: true;
  fullFloor?: number;
}): string {
  const own = app.model.data.stepResources?.[req.step];
  if (own?.memIntercept !== undefined || own?.memSlope !== undefined || own?.cap !== undefined) {
    if (req.defaultRule === undefined) return "own rule";
    const floor = req.fullFloor ?? req.defaultRule.memFloor;
    return `own rule (≥ ${own.cap === undefined ? floor : Math.min(floor, own.cap)})`;
  }
  const perProcess = app.model.data.perProcessMemGB;
  if (perProcess !== undefined) return `per process (${perProcess})`;
  const then = req.retries ? ", then 2x, 4x" : "";
  if (req.cloneFloor !== undefined) return `by clone count (≥ ${req.cloneFloor}${then})`;
  return req.defaultRule === undefined ? "default" : `default (${req.defaultRule.memFloor}${then})`;
}
</script>

<template>
  <PlBtnSecondary @click="listSteps">
    {{ app.model.data.listStepsParams ? "Refresh the steps" : "List the steps" }}
  </PlBtnSecondary>
  <div v-if="planError" class="step-settings__empty">{{ planError }}</div>
  <div v-else-if="steps.length === 0" class="step-settings__empty">
    {{
      app.model.data.listStepsParams
        ? "Planning the steps…"
        : "List the steps, or run the block once."
    }}
  </div>
  <div v-else class="step-settings__grid">
    <span class="step-settings__header">Step</span>
    <span class="step-settings__header">
      Memory floor GiB
      <PlTooltip class="info" position="top">
        <template #tooltip>
          The least memory the step gets, whatever its input size. Leave blank to use the default
          shown in grey. A step sized by clone count gets more when align estimates more clones.
          "Then 2x, 4x": the step starts at the floor shown, and a run out of memory is retried at
          twice and four times its request. A value typed here sets a minimum, not an exact amount,
          and turns off retries. A memory per sample process applies to every blank field, also
          without retries.
        </template>
      </PlTooltip>
    </span>
    <template v-for="req in steps" :key="req.step">
      <span class="step-settings__step">{{ req.step }}</span>
      <PlNumberField
        :model-value="memFloor(req.step)"
        :placeholder="placeholder(req)"
        :step="1"
        :min-value="1"
        :validate="(v) => (Number.isInteger(v) ? undefined : 'Value must be an integer')"
        clearable
        @update:model-value="(v: number | undefined) => setMemFloor(req.step, v)"
      />
    </template>
  </div>
</template>

<style scoped>
.step-settings__grid {
  display: grid;
  grid-template-columns: auto 1fr;
  align-items: center;
  gap: 8px 16px;
  margin-top: 12px;
}
.step-settings__header {
  display: flex;
  align-items: center;
  gap: 4px;
  font-weight: 600;
}
.step-settings__empty {
  color: var(--txt-03, #888);
}
</style>
