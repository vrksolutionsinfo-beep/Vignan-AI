import importlib.util
from pathlib import Path

def load_model(name):
    path = Path(__file__).resolve().parents[1] / "ml" / (name + ".py")
    spec = importlib.util.spec_from_file_location(name, path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module

def test_yield_features_do_not_see_current_or_future_outcomes():
    features = load_model("train_district_yield").features
    history = {year: year - 1990 for year in range(2000, 2005)}
    before = features(history, 2005)
    assert before[0] == 14
    assert features({**history, 2005: 999, 2006: 888}, 2005) == before
    assert features(history, 2004) is None
    assert features(history, 2006) is None

def test_planning_cutoff_and_equal_year_normalization():
    fit = load_model("train_ap_planner").fit
    years = {2010: {"Rice": 1, "Maize": 3}, 2011: {"Rice": 3, "Maize": 1}}
    result = fit(years, 2011)
    assert result[0][0] == "Rice"
    assert fit({**years, 2012: {"Cotton": 1000}}, 2011) == result
    assert fit({**years, 2010: {"Rice": 100, "Maize": 300}}, 2011) == result

