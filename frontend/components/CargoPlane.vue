<script setup lang="ts">
import { computed } from "vue";

const props = defineProps<{ go: number }>();
const fullLoad = 300;
const load = computed(() => Math.min(Math.max(props.go / fullLoad, 0), 1));
/** Le ventre se gonfle avec la charge. */
const belly = computed(() => {
  const drop = load.value * 34;
  return `M106 250 190 222 400 210 500 216 562 250 576 288 542 ${326 + drop * 0.4} 440 ${346 + drop} 240 ${350 + drop} 158 ${322 + drop * 0.5}z`;
});
/** Le sourire s'inverse quand l'avion est trop chargé. */
const mouth = computed(
  () =>
    `M500 304Q524 ${318 - load.value * 34} 548 ${298 + load.value * 6}`,
);
const tilt = computed(() => ({
  transform: `translateY(${load.value * 34 - 10}px) rotate(${load.value * 9 - 9}deg)`,
}));
const eye = computed(
  () => `translate(${-load.value * 8} ${-load.value * 10})`,
);
</script>

<template>
  <svg class="plane" viewBox="0 -70 640 490" aria-hidden="true">
    <path
      class="fill-blue"
      d="M70 60 250-34 470-20 606 96 590 300 420 396 170 372 34 240z"
    />
    <path class="fill-white" d="M56 98 118 62l66 14 30 34-60 16-92-4z" />
    <g class="plane-body" :style="tilt">
      <!-- Chaque bagage apparaît à partir de son seuil en Go. -->
      <g class="cargo" :class="{ 'cargo-on': go >= 20 }">
        <path class="fill-pink" d="m222 160 104-6 4 62-106 4z" />
        <path class="line-ink" d="m254 158 2-16 36-2 2 16" />
        <path
          class="fill-ink"
          d="m242 159 12-1 2 61-12 1zM298 156l12-1 3 62-12 1z"
        />
      </g>
      <g class="cargo" :class="{ 'cargo-on': go >= 50 }">
        <path class="fill-yellow" d="m338 164 88-10 8 58-90 6z" />
        <path class="line-ink" d="m366 160-2-15 32-4 3 15" />
        <path class="fill-ink" d="m340 184 90-9 1 9-90 9z" />
      </g>
      <g class="cargo" :class="{ 'cargo-on': go >= 90 }">
        <path class="fill-ink" d="m216 116 128-10 4 42-130 10z" />
        <path class="fill-sky" d="m232 121 94-7 3 28-94 8z" />
        <path class="fill-white" d="m333 124 7-1 1 12-7 1z" />
      </g>
      <g class="cargo" :class="{ 'cargo-on': go >= 130 }">
        <path class="fill-white" d="m358 78 44-6 24 20 6 58-66 8z" />
        <path class="fill-yellow" d="m374 104 38-5 5 36-39 5z" />
        <path class="line-ink line-thin" d="m376 122 39-5M393 101l5 37" />
      </g>
      <g class="cargo" :class="{ 'cargo-on': go >= 180 }">
        <path class="fill-white" d="m234 34 80-6 6 78-82 8z" />
        <path class="fill-ink" d="m235 48 80-6 1 6-81 6z" />
        <path
          class="fill-ink"
          d="m258 66 22-8 20 10 4 20-16 14-22-2-12-16z"
        />
        <path class="fill-sky" d="m264 70 16-6 14 8 2 12-34 4z" />
      </g>
      <g class="cargo" :class="{ 'cargo-on': go >= 220 }">
        <path
          class="fill-pink"
          d="m336 34 26-14 26 8 12 24-10 22-26 10-24-10-12-22z"
        />
        <path
          class="fill-white"
          d="m362 20 8 0 6 62-12 2zM330 48l68-6 2 10-70 8z"
        />
      </g>
      <g class="cargo" :class="{ 'cargo-on': go >= 260 }">
        <path
          class="fill-pink"
          d="m228 8 18-22 52-8 26 16-4 22-30 12-46-2z"
        />
        <path class="fill-blue" d="m254-2 18-10 26 4 2 10-28 8z" />
        <path
          class="fill-pink"
          d="m296-10 6-34-8-14 10-10 18 4 4 16-8 6 2 38z"
        />
        <path class="fill-ink" d="m322-62 18 8-14 10z" />
        <path class="fill-white" d="M308-58h6v6h-6z" />
      </g>
      <path class="fill-pink" d="m112 258-38-108 62-8 74 84z" />
      <path class="fill-sky" d="m104 262-66-22 18 36 98 16z" />
      <path class="fill-white" :d="belly" />
      <path
        class="fill-ink"
        d="m216 252 24-2 2 24-24 2zM264 249l24-1 1 24-24 2zM312 247l24-1 1 24-24 1zM360 246l24 0 0 24-24 1zM408 246l24 1-1 24-23 0z"
      />
      <path
        class="fill-white line-ink line-eye"
        d="m476 238 22-14 26 6 12 22-12 24-26 4-22-16z"
      />
      <path
        class="fill-ink"
        :transform="eye"
        d="m498 244 14-2 6 12-10 10-13-6z"
      />
      <path class="line-ink" :d="mouth" />
      <path class="fill-pink" d="m568 274 20-6 14 18-12 20-22-4z" />
      <path
        class="plane-propeller"
        d="m592 206 16 2 2 70-14 0zM594 296l16-2-4 76-14-4z"
      />
      <path class="fill-sky" d="m292 298 104 0-84 104-78 8z" />
    </g>
  </svg>
</template>
