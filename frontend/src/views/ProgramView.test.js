import { flushPromises, mount } from '@vue/test-utils';
import { createPinia } from 'pinia';
import { createMemoryHistory, createRouter } from 'vue-router';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import ProgramView from './ProgramView.vue';
import { usePropertyStore } from '@/stores/propertyStore.js';

let wrapper;
let propertyStore;
let router;
let pinia;
beforeEach(async () => {
    vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
    HTMLDialogElement.prototype.showModal = vi.fn(function () { this.setAttribute('open', ''); });
    HTMLDialogElement.prototype.close = vi.fn(function () { this.removeAttribute('open'); });
    pinia = createPinia();
    propertyStore = usePropertyStore(pinia);
    propertyStore.property = {
        programs: [
            { id: 1, name: 'Стандарт', description: 'Базовая мойка для ежедневной чистоты', price: 300, duration: 5, options: [{ id: 1, name: 'Пена', description: 'Удаляет загрязнения', passes: 2 }] },
            { id: 2, name: 'Комплекс', price: 500, options: [{ id: 2, name: 'Воск', image: '/wax.svg' }] },
        ],
        is_dry_open: true,
        addons: [{ id: 1, name: 'Дополнительная услуга', price: 100 }],
    };
    router = createRouter({ history: createMemoryHistory(), routes: [
        { path: '/programs/:programId', component: ProgramView },
        { path: '/programs', component: { template: '<div>Программы</div>' } },
        { path: '/programs/:programId/preorder', component: { template: '<div>Предзаказ</div>' } },
    ] });
    await router.push('/programs/1');
    wrapper = mount(ProgramView, { attachTo: document.body, global: { plugins: [pinia, router] } });
});

afterEach(() => {
    wrapper?.unmount();
    document.body.replaceChildren();
    vi.unstubAllGlobals();
    delete HTMLDialogElement.prototype.showModal;
    delete HTMLDialogElement.prototype.close;
});

it('shows option names without pass counts between the program heading and price', () => {
    const block = wrapper.get('.property-program-details');
    expect(block.get('.header h2').text()).toBe('Стандарт');
    expect(block.get('.header .program-card-description').text()).toBe('Базовая мойка для ежедневной чистоты');
    expect(block.find('.header .label').exists()).toBe(false);
    const options = block.findAll('.program-option');
    expect(options.map(option => option.get('.program-option-label').text())).toEqual(['Пена', 'Воск']);
    expect(options.map(option => option.attributes('aria-label'))).toEqual([
        'Пена: входит в программу',
        'Воск: не входит в программу',
    ]);
    expect(options.map(option => option.find('.program-option-check').exists())).toEqual([true, false]);
    expect(block.get('.footer .duration').text()).toContain('5 мин');
    expect(block.get('.footer .price').text()).toContain('300');
});

it('places included options before the others on the selected program screen', async () => {
    wrapper.unmount();
    await router.push('/programs/2');
    wrapper = mount(ProgramView, { attachTo: document.body, global: { plugins: [pinia, router] } });
    await flushPromises();

    const options = wrapper.findAll('.program-card-options .program-option');
    expect(options.map(option => option.attributes('aria-label').split(':')[0])).toEqual(['Воск', 'Пена']);
    expect(options.map(option => option.classes().includes('--included'))).toEqual([true, false]);
});

it('redirects a directly opened program without additional services to preorder', async () => {
    wrapper.unmount();
    propertyStore.property.addons = [];
    await router.push('/programs/1');
    wrapper = mount(ProgramView, { attachTo: document.body, global: { plugins: [pinia, router] } });
    await flushPromises();
    expect(router.currentRoute.value.path).toBe('/programs/1/preorder');
    expect(propertyStore.order.program_id).toBe(1);
});

it.each([undefined, null, '', '   \n '])('hides an empty API description (%s) even when options exist', async description => {
    propertyStore.program.description = description;
    await flushPromises();
    expect(wrapper.find('.program-card-description').exists()).toBe(false);
    expect(wrapper.findAll('.program-card-options .program-option')).toHaveLength(2);
});

it('opens descriptions only from help and closes the shared modal', async () => {
    await wrapper.get('.program-option').trigger('click');
    expect(wrapper.get('dialog').attributes('open')).toBeUndefined();
    await wrapper.get('.program-card-help').trigger('click');
    expect(wrapper.get('dialog').attributes('open')).toBeDefined();
    expect(wrapper.get('dialog .program-option-explanation strong').text()).toMatch(/^Пена \(2\sпрохода\)$/);
    expect(wrapper.get('dialog').text()).toContain('Удаляет загрязнения');
    expect(wrapper.findAll('dialog .program-option-icon')).toHaveLength(2);
    expect(wrapper.findAll('dialog .program-option-explanation')).toHaveLength(2);
    await wrapper.get('.program-options-close').trigger('click');
    expect(wrapper.get('dialog').attributes('open')).toBeUndefined();
});

it('releases included and excluded options after returning to choose a different program', async () => {
    propertyStore.property.addons = [
        { id: 1, name: 'Включённая', price: 100, options: [{ id: 11 }] },
        { id: 2, name: 'Исключённая', price: 200, options: [{ id: 12 }] },
    ];
    propertyStore.property.programs[0].included_addons = [{ id: 1 }];
    propertyStore.property.programs[0].excluded_addons = [{ id: 2 }];
    propertyStore.setProgram(1);
    await flushPromises();
    expect(wrapper.findAll('.property-addons button').map(button => button.element.disabled)).toEqual([true, true]);
    expect(propertyStore.order.total_amount).toBe(300);

    wrapper.unmount();
    await router.push('/programs');
    await router.push('/programs/2');
    wrapper = mount(ProgramView, { attachTo: document.body, global: { plugins: [pinia, router] } });
    await flushPromises();
    expect(wrapper.findAll('.property-addons button').map(button => button.element.disabled)).toEqual([false, false]);
    await wrapper.findAll('.property-addons button')[0].trigger('click');
    expect(propertyStore.order.total_amount).toBe(600);
    expect(propertyStore.order.addons).toEqual([{ id: 1, quantity: 1 }]);
});

it('keeps ordinary selected options when returning from preorder to the same program', async () => {
    await wrapper.get('.property-addons button').trigger('click');
    expect(propertyStore.order.total_amount).toBe(400);

    wrapper.unmount();
    await router.push('/programs/1/preorder');
    await router.push('/programs/1');
    wrapper = mount(ProgramView, { attachTo: document.body, global: { plugins: [pinia, router] } });
    await flushPromises();
    expect(wrapper.get('.property-addons button').classes()).toContain('--active');
    expect(propertyStore.order.total_amount).toBe(400);
});
