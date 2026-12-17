<script setup>
defineProps({ options: { type: Array, required: true } });
</script>

<template>
    <ul v-if="options.length" class="program-card-options" aria-label="Состав программы">
        <li v-for="option in options" :key="option.key">
            <div
                class="program-option"
                :class="{ '--included': option.included }"
                role="img"
                :aria-label="`${option.name}: ${option.included ? 'входит в программу' : 'не входит в программу'}`"
            >
                <span class="program-option-icon" aria-hidden="true">
                    <img v-if="option.image" :src="option.image" alt="">
                    <svg v-else class="__svg"><use xlink:href="#receipt" /></svg>
                </span>
                <span class="program-option-label">{{ option.name }}</span>
                <span v-if="option.included" class="program-option-check" aria-hidden="true">✓</span>
            </div>
        </li>
    </ul>
</template>

<style scoped>
.program-card-options {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 0.25rem 0.2rem;
    padding: 0;
    margin: 0;
    list-style: none;
}

.program-card-options > li {
    min-width: 0;
}

.program-option {
    height: 100%;
    gap: 0.06rem;
    padding: 0.2rem 0.12rem 0.25rem;
}

.program-option.--included {
    background: color-mix(in srgb, var(--green-color) 80%, black);
}

.program-option-icon {
    max-width: 1.75rem;
}

.program-option-label {
    margin-block: auto;
    font-size: clamp(11px, 0.49rem, 18px);
    font-weight: 700;
    line-height: 1.1;
    letter-spacing: -0.02em;
    text-wrap: balance;
}

.program-option:not(.--included) .program-option-label {
    color: #141d30;
}

.program-option-check {
    position: absolute;
    top: 0.08rem;
    right: 0.12rem;
    font-size: 0.55rem;
    font-weight: 700;
    line-height: 1;
}
</style>
