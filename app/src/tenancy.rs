// Values in Membership must come from the server-side membership query.
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub struct Scope {
    pub provider: u128,
    pub organization: u128,
}

pub struct Membership {
    pub user: u64,
    pub scope: Scope,
    pub verified: bool,
    pub suspended: bool,
}

pub fn resolve(actor: u64, organization: u128, memberships: &[Membership]) -> Option<Scope> {
    let mut valid = memberships.iter().filter(|m| {
        m.user == actor && m.scope.organization == organization && m.verified && !m.suspended
    });
    let scope = valid.next()?.scope;
    valid.next().is_none().then_some(scope)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn member() -> Membership {
        Membership {
            user: 7,
            scope: Scope { provider: 8, organization: 9 },
            verified: true,
            suspended: false,
        }
    }

    #[test]
    fn derives_provider() {
        assert_eq!(resolve(7, 9, &[member()]), Some(member().scope));
    }

    #[test]
    fn denies_foreign_user_or_organization() {
        assert_eq!(resolve(6, 9, &[member()]), None);
        assert_eq!(resolve(7, 10, &[member()]), None);
    }

    #[test]
    fn denies_inactive_or_ambiguous() {
        assert_eq!(resolve(7, 9, &[Membership { suspended: true, ..member() }]), None);
        assert_eq!(resolve(7, 9, &[Membership { verified: false, ..member() }]), None);
        assert_eq!(resolve(7, 9, &[member(), member()]), None);
    }
}
