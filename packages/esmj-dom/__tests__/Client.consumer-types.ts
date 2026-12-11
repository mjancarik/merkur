import { createEsmjDomWidget } from '../src/client';

type State = { count: number };
type Props = { label: string };
type IsAssignable<From, To> = [From] extends [To] ? true : false;
type IsEqual<Left, Right> =
  (<Value>() => Value extends Left ? 1 : 2) extends
  (<Value>() => Value extends Right ? 1 : 2)
    ? true
    : false;
type Assert<Value extends true> = Value;
type AssertFalse<Value extends false> = Value;

type Definition = Parameters<
  typeof createEsmjDomWidget<State, Props>
>[0];
type Factory = ReturnType<typeof createEsmjDomWidget<State, Props>>;
type Widget = Awaited<ReturnType<Factory>>;
type ViewWidget = Parameters<Definition['viewFactory']>[0];
type Load = NonNullable<Definition['load']>;
type Bootstrap = NonNullable<Definition['bootstrap']>;
type Teardown = NonNullable<Definition['teardown']>;
type LoadResult = Awaited<ReturnType<Load>>;
type Info = Awaited<ReturnType<Widget['info']>>;
type InfoCallbackResult = Awaited<
  ReturnType<NonNullable<Definition['info']>>
>;
type StateSetter = Parameters<Widget['setState']>[0];
type PropsSetter = Parameters<Widget['setProps']>[0];
type CountSignal = NonNullable<Widget['state']['count']>;
type LabelSignal = NonNullable<Widget['props']['label']>;
type BootstrapCount = ReturnType<
  NonNullable<Parameters<Bootstrap>[0]['state']['count']>['get']
>;
type TeardownCount = ReturnType<
  NonNullable<Parameters<Teardown>[0]['state']['count']>['get']
>;

type ConsumerTypeAssertions = [
  Assert<IsEqual<ReturnType<CountSignal['get']>, number | undefined>>,
  Assert<IsEqual<ReturnType<LabelSignal['get']>, string | undefined>>,
  Assert<IsEqual<LoadResult, State | undefined>>,
  Assert<IsAssignable<Partial<State>, StateSetter>>,
  Assert<
    IsAssignable<
      (previous: Partial<State>) => Partial<State>,
      StateSetter
    >
  >,
  Assert<IsAssignable<Partial<Props>, PropsSetter>>,
  Assert<
    IsAssignable<
      (previous: Partial<Props>) => Partial<Props>,
      PropsSetter
    >
  >,
  Assert<IsEqual<Parameters<ViewWidget['setState']>['length'], 1>>,
  AssertFalse<IsAssignable<{ count: CountSignal }, StateSetter>>,
  AssertFalse<IsAssignable<{ count: CountSignal }, Info['state']>>,
  AssertFalse<IsAssignable<'cout', keyof Widget['state']>>,
  Assert<
    IsAssignable<
      Exclude<InfoCallbackResult, null | undefined>,
      Record<string, unknown>
    >
  >,
  Assert<
    IsEqual<
      InfoCallbackResult,
      Record<string, unknown> | null | undefined
    >
  >,
  Assert<IsEqual<BootstrapCount, number | undefined>>,
  Assert<IsEqual<TeardownCount, number | undefined>>,
];

declare const widget: Widget;
declare const viewWidget: ViewWidget;
declare const setup: NonNullable<Definition['setup']>;
declare const create: NonNullable<Definition['create']>;
declare const info: NonNullable<Definition['info']>;

// Compile-time consumer examples for the lifecycle and bound view surfaces.
type SetupState = ReturnType<
  NonNullable<Parameters<typeof setup>[0]['state']['count']>['get']
>;
type CreateState = ReturnType<
  NonNullable<Parameters<typeof create>[0]['state']['count']>['get']
>;
type InfoState = ReturnType<typeof info>;
type WidgetCount = ReturnType<CountSignal['get']>;
type ViewCount = ReturnType<
  NonNullable<ViewWidget['state']['count']>['get']
>;
type WidgetInfo = Awaited<ReturnType<typeof widget.info>>;

type MoreConsumerAssertions = [
  Assert<IsEqual<SetupState, number | undefined>>,
  Assert<IsEqual<CreateState, number | undefined>>,
  Assert<IsEqual<WidgetCount, number | undefined>>,
  Assert<IsEqual<ViewCount, number | undefined>>,
  Assert<IsAssignable<string, Parameters<typeof widget.info>[0]>>,
  Assert<
    IsAssignable<
      Exclude<Awaited<InfoState>, null | undefined>,
      Record<string, unknown>
    >
  >,
  Assert<IsAssignable<WidgetInfo['state'], Partial<State>>>,
];
